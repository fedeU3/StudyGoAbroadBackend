import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { PagosEntity } from './pagos.entity';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';
import { ViajesPasajerosEntity } from '../viajes-pasajeros/viajes-pasajeros.entity';
import { ViajesEntity } from '../viajes/viajes.entity';
import { CuotasViajeEntity } from '../cuotas-viaje/cuotas-viaje.entity';
import { CreatePagoDto } from './dto/create-pago.dto';
import { UpdatePagoDto } from './dto/update-pago.dto';
import { MONEDA } from '../cuotas-viaje/morosidad';
import { aplicarPago } from './recibo';

@Injectable()
export class PagosService {
  constructor(
    @InjectRepository(PagosEntity)
    private readonly pagosRepository: Repository<PagosEntity>,
    @InjectRepository(PasajerosEntity)
    private readonly pasajerosRepository: Repository<PasajerosEntity>,
    @InjectRepository(ViajesPasajerosEntity)
    private readonly viajesPasajerosRepository: Repository<ViajesPasajerosEntity>,
    @InjectRepository(ViajesEntity)
    private readonly viajesRepository: Repository<ViajesEntity>,
    @InjectRepository(CuotasViajeEntity)
    private readonly cuotasRepository: Repository<CuotasViajeEntity>,
  ) {}

  // Historial del pasajero (de todos sus viajes) con el total abonado.
  // El estado de cada cuota está en /viajes/:id/pasajeros/:idPasajero/estado-cuenta.
  async getByPasajero(idPasajero: number) {
    await this.getPasajero(idPasajero);

    const items = await this.pagosRepository.find({
      where: { idPasajero },
      relations: { medioDePago: true },
      order: { fechaPago: 'ASC', idPago: 'ASC' },
    });

    // La suma la hace PostgreSQL sobre DECIMAL: el resultado es exacto
    const fila = await this.pagosRepository
      .createQueryBuilder('pago')
      .select('COALESCE(SUM(pago.montoAbonado), 0)::text', 'total')
      .where('pago.idPasajero = :idPasajero', { idPasajero })
      .getRawOne<{ total: string }>();

    return { items, totalAbonado: fila?.total ?? '0.00' };
  }

  async create(idPasajero: number, dto: CreatePagoDto) {
    await this.getPasajero(idPasajero);
    await this.validarInscripcion(idPasajero, dto.idViaje);
    this.validarFecha(dto.fechaPago);

    const pago = this.pagosRepository.create({
      ...dto,
      idPasajero,
      fechaPago: new Date(dto.fechaPago),
    });
    return this.pagosRepository.save(pago);
  }

  // Todo lo que va en el recibo impreso. El saldo es el del viaje después de este pago:
  // cuentan los pagos anteriores (por fecha) y este, no los posteriores.
  async getRecibo(id: number) {
    const pago = await this.pagosRepository.findOne({
      where: { idPago: id },
      relations: { medioDePago: true, pasajero: { institucion: true } },
    });
    if (!pago) {
      throw new NotFoundException(`Pago con id ${id} no encontrado`);
    }

    const { pasajero } = pago;
    const recibo = {
      numeroRecibo: pago.idPago,
      fechaPago: pago.fechaPago,
      montoAbonado: pago.montoAbonado,
      moneda: MONEDA,
      medioDePago: {
        idMedioDePago: pago.medioDePago.idMedioDePago,
        medioDePago: pago.medioDePago.medioDePago,
      },
      pasajero: {
        idPasajero: pasajero.idPasajero,
        nombres: pasajero.nombres,
        apellido: pasajero.apellido,
        dni: pasajero.dni,
        institucion: {
          idInstitucion: pasajero.institucion.idInstitucion,
          institucion: pasajero.institucion.institucion,
        },
      },
    };

    // Pagos cargados antes del plan de cuotas: no están asociados a un viaje
    if (pago.idViaje === null) {
      const sinCuotas: ReturnType<typeof aplicarPago>['cuotasCubiertas'] = [];
      return {
        ...recibo,
        viaje: null,
        cuotasCubiertas: sinCuotas,
        estadoCuenta: null,
      };
    }

    const viaje = await this.viajesRepository.findOne({
      where: { idViaje: pago.idViaje },
      relations: { programa: true },
    });
    const cuotas = await this.cuotasRepository.find({
      where: { idViaje: pago.idViaje, estado: 'A' },
      order: { fechaVencimiento: 'ASC', numeroCuota: 'ASC' },
    });

    // Anteriores = fecha menor, o misma fecha y cargados antes
    const fila = await this.pagosRepository
      .createQueryBuilder('pago')
      .select('COALESCE(SUM(pago.montoAbonado), 0)::text', 'total')
      .where('pago.idPasajero = :idPasajero AND pago.idViaje = :idViaje', {
        idPasajero: pago.idPasajero,
        idViaje: pago.idViaje,
      })
      .andWhere(
        '(pago.fechaPago < :fecha OR (pago.fechaPago = :fecha AND pago.idPago < :idPago))',
        {
          fecha: pago.fechaPago,
          idPago: pago.idPago,
        },
      )
      .getRawOne<{ total: string }>();

    const { cuotasCubiertas, ...estadoCuenta } = aplicarPago(
      cuotas.map(({ idCuota, numeroCuota, monto, fechaVencimiento }) => ({
        idCuota,
        numeroCuota,
        monto,
        fechaVencimiento,
      })),
      fila?.total ?? '0.00',
      pago.montoAbonado,
    );

    return {
      ...recibo,
      viaje: viaje && {
        idViaje: viaje.idViaje,
        fechaSalida: viaje.fechaSalida,
        programa: {
          idPrograma: viaje.programa.idPrograma,
          nombrePrograma: viaje.programa.nombrePrograma,
        },
      },
      cuotasCubiertas,
      estadoCuenta,
    };
  }

  // También sirve para asignarle el viaje a un pago viejo que no lo tiene
  async update(id: number, dto: UpdatePagoDto) {
    const pago = await this.pagosRepository.findOneBy({ idPago: id });
    if (!pago) {
      throw new NotFoundException(`Pago con id ${id} no encontrado`);
    }

    if (dto.idViaje !== undefined) {
      await this.validarInscripcion(pago.idPasajero, dto.idViaje);
      pago.idViaje = dto.idViaje;
    }
    if (dto.fechaPago) {
      this.validarFecha(dto.fechaPago);
      pago.fechaPago = new Date(dto.fechaPago);
    }
    if (dto.idMedioDePago !== undefined) pago.idMedioDePago = dto.idMedioDePago;
    if (dto.montoAbonado) pago.montoAbonado = dto.montoAbonado;

    return this.pagosRepository.save(pago);
  }

  private async getPasajero(idPasajero: number) {
    const pasajero = await this.pasajerosRepository.findOneBy({ idPasajero });
    if (!pasajero) {
      throw new NotFoundException(
        `Pasajero con id ${idPasajero} no encontrado`,
      );
    }

    return pasajero;
  }

  // El pago es de una inscripción: el pasajero tiene que estar en ese viaje
  private async validarInscripcion(idPasajero: number, idViaje: number) {
    const inscripto = await this.viajesPasajerosRepository.existsBy({
      idPasajero,
      idViaje,
    });
    if (!inscripto) {
      throw new BadRequestException(
        `El pasajero con id ${idPasajero} no está en el viaje ${idViaje}`,
      );
    }
  }

  private validarFecha(fechaPago: string) {
    if (new Date(fechaPago) > new Date()) {
      throw new BadRequestException('fechaPago no puede ser futura');
    }
  }
}
