import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { CuotasViajeEntity } from './cuotas-viaje.entity';
import { ViajesEntity } from '../viajes/viajes.entity';
import { ViajesPasajerosEntity } from '../viajes-pasajeros/viajes-pasajeros.entity';
import { PagosEntity } from '../pagos/pagos.entity';
import { MorosidadService } from './morosidad.service';
import { CreateCuotaViajeDto } from './dto/create-cuota-viaje.dto';
import { UpdateCuotaViajeDto } from './dto/update-cuota-viaje.dto';
import { GenerarPlanDto } from './dto/generar-plan.dto';
import { hoy } from '../common/validators/formats';
import {
  MONEDA,
  aCentavos,
  deCentavos,
  estadoCuota,
  mesesAdeudados,
  montosDelPlan,
  resumenMorosidad,
  saldoCuota,
  vencimientoMensual,
} from './morosidad';

@Injectable()
export class CuotasViajeService {
  constructor(
    @InjectRepository(CuotasViajeEntity)
    private readonly cuotasRepository: Repository<CuotasViajeEntity>,
    @InjectRepository(ViajesEntity)
    private readonly viajesRepository: Repository<ViajesEntity>,
    @InjectRepository(ViajesPasajerosEntity)
    private readonly viajesPasajerosRepository: Repository<ViajesPasajerosEntity>,
    @InjectRepository(PagosEntity)
    private readonly pagosRepository: Repository<PagosEntity>,
    private readonly morosidadService: MorosidadService,
  ) {}

  // Plan del viaje. Avisa (sin bloquear) si las cuotas activas no suman el monto del programa.
  async getPlan(idViaje: number, incluirBajas = false) {
    const viaje = await this.getViaje(idViaje);

    const items = await this.cuotasRepository.find({
      where: { idViaje, ...(incluirBajas ? {} : { estado: 'A' }) },
      order: { numeroCuota: 'ASC' },
    });

    const activas = items.filter((cuota) => cuota.estado === 'A');
    const totalPlan = deCentavos(
      activas.reduce((suma, cuota) => suma + aCentavos(cuota.monto), 0),
    );
    const montoTotalViaje = viaje.programa.montoTotalViaje;
    const advertencias =
      activas.length && aCentavos(totalPlan) !== aCentavos(montoTotalViaje)
        ? [
            `Las cuotas suman ${totalPlan} y el monto total del programa es ${montoTotalViaje}`,
          ]
        : [];

    return { idViaje, items, totalPlan, montoTotalViaje, advertencias };
  }

  async create(idViaje: number, dto: CreateCuotaViajeDto) {
    await this.getViaje(idViaje);

    await this.cuotasRepository.save(
      this.cuotasRepository.create({ ...dto, idViaje, estado: 'A' }),
    );
    return this.getPlan(idViaje);
  }

  async update(idViaje: number, idCuota: number, dto: UpdateCuotaViajeDto) {
    const cuota = await this.cuotasRepository.findOneBy({ idCuota, idViaje });
    if (!cuota) {
      throw new NotFoundException(
        `Cuota con id ${idCuota} no encontrada en el viaje ${idViaje}`,
      );
    }

    await this.cuotasRepository.save(this.cuotasRepository.merge(cuota, dto));
    return this.getPlan(idViaje);
  }

  // Solo para un viaje sin cuotas: si ya tiene, se editan una por una.
  // Los números de cuota son únicos aunque la cuota esté dada de baja.
  async generar(idViaje: number, dto: GenerarPlanDto) {
    const viaje = await this.getViaje(idViaje);

    if (await this.cuotasRepository.existsBy({ idViaje })) {
      throw new ConflictException(
        'El viaje ya tiene cuotas cargadas: se editan una por una',
      );
    }

    const total = aCentavos(viaje.programa.montoTotalViaje);
    const primera = aCentavos(dto.montoPrimeraCuota);
    const restantes = dto.cantidadCuotas - 1;
    if (restantes > 0 && total - primera < restantes) {
      throw new BadRequestException(
        `montoPrimeraCuota tiene que dejar saldo para las otras ${restantes} cuotas (monto total del programa: ${viaje.programa.montoTotalViaje})`,
      );
    }

    const montos = montosDelPlan(
      viaje.programa.montoTotalViaje,
      dto.montoPrimeraCuota,
      dto.cantidadCuotas,
    );
    // save con un array corre en una sola transacción: se guardan todas o ninguna
    await this.cuotasRepository.save(
      montos.map((monto, indice) =>
        this.cuotasRepository.create({
          idViaje,
          numeroCuota: indice + 1,
          monto,
          fechaVencimiento: vencimientoMensual(
            dto.fechaPrimerVencimiento,
            indice,
          ),
          estado: 'A',
        }),
      ),
    );

    return this.getPlan(idViaje);
  }

  // Cada cuota del viaje con lo que se le aplicó de los pagos del pasajero
  async estadoCuenta(idViaje: number, idPasajero: number, fecha = hoy()) {
    const inscripto = await this.viajesPasajerosRepository.existsBy({
      idViaje,
      idPasajero,
    });
    if (!inscripto) {
      throw new NotFoundException(
        `El pasajero con id ${idPasajero} no está en el viaje ${idViaje}`,
      );
    }

    const cuotas = await this.morosidadService.cuotasAplicadas({
      idsPasajeros: [idPasajero],
      idViaje,
    });
    const fila = await this.pagosRepository
      .createQueryBuilder('pago')
      .select('COALESCE(SUM(pago.montoAbonado), 0)::text', 'total')
      .where('pago.idPasajero = :idPasajero AND pago.idViaje = :idViaje', {
        idPasajero,
        idViaje,
      })
      .getRawOne<{ total: string }>();
    const total = fila?.total ?? '0.00';

    const totalPlan = cuotas.reduce(
      (suma, cuota) => suma + aCentavos(cuota.monto),
      0,
    );

    return {
      idViaje,
      idPasajero,
      cuotas: cuotas.map(
        ({ idCuota, numeroCuota, monto, fechaVencimiento, aplicado }) => ({
          idCuota,
          numeroCuota,
          monto,
          fechaVencimiento,
          aplicado,
          saldo: saldoCuota({ monto, aplicado }),
          estado: estadoCuota({ monto, aplicado, fechaVencimiento }, fecha),
        }),
      ),
      totalPlan: deCentavos(totalPlan),
      totalAbonado: total,
      saldo: deCentavos(Math.max(totalPlan - aCentavos(total), 0)),
      moneda: MONEDA,
      ...resumenMorosidad(mesesAdeudados(cuotas, fecha)),
    };
  }

  private async getViaje(idViaje: number) {
    const viaje = await this.viajesRepository.findOne({
      where: { idViaje },
      relations: { programa: true },
    });
    if (!viaje) {
      throw new NotFoundException(`Viaje con id ${idViaje} no encontrado`);
    }

    return viaje;
  }
}
