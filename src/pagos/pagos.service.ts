import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { PagosEntity } from './pagos.entity';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';
import { ViajesPasajerosEntity } from '../viajes-pasajeros/viajes-pasajeros.entity';
import { ViajesEntity } from '../viajes/viajes.entity';
import { CuotasViajeEntity } from '../cuotas-viaje/cuotas-viaje.entity';
import { CreatePagoDto } from './dto/create-pago.dto';
import { UpdatePagoDto } from './dto/update-pago.dto';
import { PagosQueryDto } from './dto/pagos-query.dto';
import { Paginated } from '../common/dto/pagination-query.dto';
import { MONEDA } from '../cuotas-viaje/morosidad';
import { aplicarPago, CuotaCubierta, cuotasCubiertasPorPago } from './recibo';

// El viaje no es una relación de la entidad (la FK es compuesta con ViajesPasajeros):
// en el listado se agrega con un join mapeado
type PagoConViaje = PagosEntity & { viaje?: ViajesEntity | null };

export interface PagoListado {
  idPago: number;
  idPasajero: number;
  idViaje: number | null;
  idMedioDePago: number;
  numeroCuota: number | null;
  montoAbonado: string;
  fechaPago: Date;
  medioDePago: { idMedioDePago: number; medioDePago: string };
  pasajero: {
    idPasajero: number;
    nombres: string;
    apellido: string;
    dni: string;
    estado: string;
    institucion: { idInstitucion: number; institucion: string } | null;
  };
  viaje: {
    idViaje: number;
    fechaSalida: string;
    programa: { idPrograma: number; nombrePrograma: string };
  } | null;
  cuotasCubiertas: CuotaCubierta[];
}

// Día siguiente de una fecha YYYY-MM-DD (para que fechaHasta incluya todo ese día)
function diaSiguiente(fecha: string): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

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

  // Listado general de pagos, del más reciente al más viejo, con los datos del pasajero,
  // su institución y el viaje. `totalCobrado` es la suma de todos los pagos que pasan
  // los filtros (no solo los de la página).
  async getAll(
    query: PagosQueryDto,
  ): Promise<Paginated<PagoListado> & { totalCobrado: string }> {
    if (
      query.fechaDesde &&
      query.fechaHasta &&
      query.fechaDesde > query.fechaHasta
    ) {
      throw new BadRequestException(
        'fechaDesde no puede ser posterior a fechaHasta',
      );
    }

    const { page, limit } = query;
    const [pagos, total] = await this.filtrados(query)
      .leftJoinAndSelect('pasajero.institucion', 'institucion')
      .leftJoinAndSelect('pago.medioDePago', 'medioDePago')
      .leftJoinAndMapOne(
        'pago.viaje',
        ViajesEntity,
        'viaje',
        'viaje.idViaje = pago.idViaje',
      )
      .leftJoinAndSelect('viaje.programa', 'programa')
      .addSelect([
        'pasajero.idPasajero',
        'pasajero.nombres',
        'pasajero.apellido',
        'pasajero.dni',
        'pasajero.estado',
      ])
      .orderBy('pago.fechaPago', 'DESC')
      .addOrderBy('pago.idPago', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    // La suma la hace PostgreSQL sobre DECIMAL: el resultado es exacto.
    // El cast a (15, 2) hace que sin pagos devuelva "0.00" y no "0".
    const fila = await this.filtrados(query)
      .select(
        'COALESCE(SUM(pago.montoAbonado), 0)::numeric(15, 2)::text',
        'total',
      )
      .getRawOne<{ total: string }>();

    const cubiertas = await this.cuotasCubiertasDe(pagos);

    const items = (pagos as PagoConViaje[]).map(
      (pago): PagoListado => ({
        idPago: pago.idPago,
        idPasajero: pago.idPasajero,
        idViaje: pago.idViaje,
        idMedioDePago: pago.idMedioDePago,
        numeroCuota: pago.numeroCuota,
        montoAbonado: pago.montoAbonado,
        fechaPago: pago.fechaPago,
        medioDePago: {
          idMedioDePago: pago.medioDePago.idMedioDePago,
          medioDePago: pago.medioDePago.medioDePago,
        },
        pasajero: {
          idPasajero: pago.pasajero.idPasajero,
          nombres: pago.pasajero.nombres,
          apellido: pago.pasajero.apellido,
          dni: pago.pasajero.dni,
          estado: pago.pasajero.estado,
          institucion: pago.pasajero.institucion
            ? {
                idInstitucion: pago.pasajero.institucion.idInstitucion,
                institucion: pago.pasajero.institucion.institucion,
              }
            : null,
        },
        viaje: pago.viaje
          ? {
              idViaje: pago.viaje.idViaje,
              fechaSalida: pago.viaje.fechaSalida,
              programa: {
                idPrograma: pago.viaje.programa.idPrograma,
                nombrePrograma: pago.viaje.programa.nombrePrograma,
              },
            }
          : null,
        cuotasCubiertas: cubiertas.get(pago.idPago) ?? [],
      }),
    );

    return { items, total, page, limit, totalCobrado: fila?.total ?? '0.00' };
  }

  // Consulta base del listado con todos los filtros aplicados. Se usa para la página y para el total.
  private filtrados(query: PagosQueryDto): SelectQueryBuilder<PagosEntity> {
    const qb = this.pagosRepository
      .createQueryBuilder('pago')
      .innerJoin('pago.pasajero', 'pasajero');

    // Cada palabra tiene que aparecer en nombres, apellido o DNI
    const palabras = (query.search ?? '').trim().split(/\s+/).filter(Boolean);
    palabras.forEach((palabra, i) => {
      qb.andWhere(
        `(pasajero.nombres ILIKE :p${i} OR pasajero.apellido ILIKE :p${i} OR pasajero.dni ILIKE :p${i})`,
        { [`p${i}`]: `%${palabra}%` },
      );
    });

    if (query.idInstitucion) {
      qb.andWhere('pasajero.idInstitucion = :idInstitucion', {
        idInstitucion: query.idInstitucion,
      });
    }
    if (query.idViaje) {
      qb.andWhere('pago.idViaje = :idViaje', { idViaje: query.idViaje });
    }
    if (query.idMedioDePago) {
      qb.andWhere('pago.idMedioDePago = :idMedioDePago', {
        idMedioDePago: query.idMedioDePago,
      });
    }
    if (query.fechaDesde) {
      qb.andWhere('pago.fechaPago >= :desde', { desde: query.fechaDesde });
    }
    if (query.fechaHasta) {
      qb.andWhere('pago.fechaPago < :hasta', {
        hasta: diaSiguiente(query.fechaHasta),
      });
    }

    return qb;
  }

  // Cuotas que cubre cada pago de la página. Para saber qué cubre un pago hay que aplicar antes
  // todos los pagos anteriores de su inscripción, así que se traen completos los de cada inscripción.
  private async cuotasCubiertasDe(
    pagos: PagosEntity[],
  ): Promise<Map<number, CuotaCubierta[]>> {
    const resultado = new Map<number, CuotaCubierta[]>();
    const conViaje = pagos.filter((pago) => pago.idViaje !== null);
    if (!conViaje.length) return resultado;

    const idsViaje = [...new Set(conViaje.map((pago) => pago.idViaje!))];
    const inscripciones = [
      ...new Map(
        conViaje.map((pago) => [
          `${pago.idPasajero}-${pago.idViaje}`,
          { idPasajero: pago.idPasajero, idViaje: pago.idViaje! },
        ]),
      ).values(),
    ];

    const [cuotas, pagosInscripciones] = await Promise.all([
      this.cuotasRepository.find({
        where: { idViaje: In(idsViaje), estado: 'A' },
        order: { fechaVencimiento: 'ASC', numeroCuota: 'ASC' },
      }),
      this.pagosRepository.find({
        select: {
          idPago: true,
          idPasajero: true,
          idViaje: true,
          montoAbonado: true,
          fechaPago: true,
        },
        where: inscripciones,
        order: { fechaPago: 'ASC', idPago: 'ASC' },
      }),
    ]);

    for (const { idPasajero, idViaje } of inscripciones) {
      const plan = cuotas
        .filter((cuota) => cuota.idViaje === idViaje)
        .map(({ idCuota, numeroCuota, monto, fechaVencimiento }) => ({
          idCuota,
          numeroCuota,
          monto,
          fechaVencimiento,
        }));
      const propios = pagosInscripciones.filter(
        (pago) => pago.idPasajero === idPasajero && pago.idViaje === idViaje,
      );
      for (const [idPago, cubiertas] of cuotasCubiertasPorPago(plan, propios)) {
        resultado.set(idPago, cubiertas);
      }
    }

    return resultado;
  }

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
