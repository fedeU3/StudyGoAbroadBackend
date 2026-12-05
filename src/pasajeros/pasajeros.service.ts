import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  FindOptionsSelect,
  FindOptionsWhere,
  ILike,
  In,
  Repository,
} from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { PasajerosEntity } from './pasajeros.entity';
import { CreatePasajeroDto } from './dto/create-pasajero.dto';
import { UpdatePasajeroDto } from './dto/update-pasajero.dto';
import { PasajerosQueryDto } from './dto/pasajeros-query.dto';
import { Paginated } from '../common/dto/pagination-query.dto';
import { hoy } from '../common/validators/formats';
import { MorosidadService } from '../cuotas-viaje/morosidad.service';
import {
  AlertaMorosidad,
  CuotaAplicada,
  MONEDA,
  aCentavos,
  alertaDe,
  deCentavos,
  estadoCuota,
  morosidadPorPasajero,
  resumenMorosidad,
  saldoCuota,
  saldosPorInscripcion,
} from '../cuotas-viaje/morosidad';
import {
  CAMPOS_CONTACTO,
  CAMPOS_PASAJERO,
  ESTADOS_INFO,
  EstadoInfo,
  completitud,
} from './completitud';

// Máximo de pasajeros para el listado de impresión (?todos=true)
export const TOPE_IMPRESION = 1000;

// Campos del listado: alergia y dieta solo se muestran en el detalle
const LISTADO_SELECT = {
  idPasajero: true,
  idFactura: true,
  idPasaporte: true,
  idProvincia: true,
  idCiudad: true,
  idInstitucion: true,
  nombres: true,
  apellido: true,
  dni: true,
  fechaNacimiento: true,
  nacionalidad: true,
  domicilio: true,
  email: true,
  linkETA: true,
  etaHecha: true,
  linkAutorizacion: true,
  tipoAutorizacion: true,
  autorizacionHecha: true,
  asistenciaViajero: true,
  asistenciaHecha: true,
  estado: true,
  institucion: { idInstitucion: true, institucion: true },
};

// Lo que necesita el indicador de completitud, incluidos alergia, dieta y los contactos
const COMPLETITUD_SELECT = {
  idPasajero: true,
  ...Object.fromEntries(CAMPOS_PASAJERO.map((campo) => [campo, true])),
  contactos: {
    idContacto: true,
    estado: true,
    ...Object.fromEntries(CAMPOS_CONTACTO.map((campo) => [campo, true])),
  },
} as FindOptionsSelect<PasajerosEntity>;

type Completitud = ReturnType<typeof completitud>;

type PasajeroListado = PasajerosEntity &
  Completitud & {
    mesesAdeudados: number;
    alertaMorosidad: AlertaMorosidad;
    pagosDelMes?: ReturnType<typeof cuotaDelMes>[];
  };

// Cuota que vence en el mes pedido, tal como se muestra en el listado
function cuotaDelMes(cuota: CuotaAplicada, fecha: string) {
  return {
    idViaje: cuota.idViaje,
    nombrePrograma: cuota.nombrePrograma,
    idCuota: cuota.idCuota,
    numeroCuota: cuota.numeroCuota,
    monto: cuota.monto,
    fechaVencimiento: cuota.fechaVencimiento,
    aplicado: cuota.aplicado,
    saldo: saldoCuota(cuota),
    estado: estadoCuota(cuota, fecha),
  };
}

@Injectable()
export class PasajerosService {
  constructor(
    @InjectRepository(PasajerosEntity)
    private readonly pasajerosRepository: Repository<PasajerosEntity>,
    private readonly morosidadService: MorosidadService,
  ) {}

  async getAll(query: PasajerosQueryDto): Promise<
    Paginated<PasajeroListado> & {
      totalMes?: { esperado: string; cobrado: string; pendiente: string };
    }
  > {
    if (query.soloPendientes && !query.mesVencimiento) {
      throw new BadRequestException(
        'soloPendientes se usa junto con mesVencimiento',
      );
    }

    const filtros: FindOptionsWhere<PasajerosEntity> = {};
    if (!query.incluirBajas) filtros.estado = 'A';
    if (query.idInstitucion) filtros.idInstitucion = query.idInstitucion;
    if (query.idProvincia) filtros.idProvincia = query.idProvincia;

    // Con busqueda, cada campo es una alternativa (OR) que conserva los filtros
    const where = query.search
      ? (['apellido', 'nombres', 'dni', 'email'] as const).map((campo) => ({
          ...filtros,
          [campo]: ILike(`%${query.search}%`),
        }))
      : filtros;

    // Para imprimir se traen todos de una vez, hasta un tope
    const { page, limit } = query.todos
      ? { page: 1, limit: TOPE_IMPRESION }
      : query;

    const fecha = hoy();
    const mes = query.mesVencimiento;
    const estadosInfo = this.estadosInfoPedidos(query);
    let items: PasajerosEntity[];
    let total: number;
    let cuotas: CuotaAplicada[];
    let completitudes: Map<number, Completitud> | undefined;
    let idsFiltrados: number[] = [];

    if (!query.alertaMorosidad?.length && !mes && !estadosInfo) {
      [items, total] = await this.pasajerosRepository.findAndCount({
        select: LISTADO_SELECT,
        relations: { institucion: true },
        where,
        order: { apellido: 'ASC', nombres: 'ASC' },
        skip: (page - 1) * limit,
        take: limit,
      });
      this.validarTopeImpresion(query, total);
      cuotas = await this.cuotasDe(
        items.map((pasajero) => pasajero.idPasajero),
      );
    } else {
      // La morosidad, los vencimientos y la completitud se calculan, así que estos filtros se aplican
      // sobre todos los pasajeros que pasan los demás filtros y recién después se pagina:
      // así `total` es correcto.
      const candidatos = await this.pasajerosRepository.find({
        select: { idPasajero: true, apellido: true, nombres: true },
        where,
        order: { apellido: 'ASC', nombres: 'ASC' },
      });
      cuotas = await this.cuotasDe(
        candidatos.map((pasajero) => pasajero.idPasajero),
      );
      const meses = morosidadPorPasajero(cuotas, fecha);

      idsFiltrados = candidatos.map((pasajero) => pasajero.idPasajero);
      if (query.alertaMorosidad?.length) {
        const alertas = query.alertaMorosidad;
        idsFiltrados = idsFiltrados.filter((id) =>
          alertas.includes(alertaDe(meses.get(id) ?? 0)),
        );
      }
      if (mes) {
        const conCuotaEnElMes = new Set(
          cuotas
            .filter((cuota) => cuota.fechaVencimiento.startsWith(mes))
            .filter(
              (cuota) =>
                !query.soloPendientes || estadoCuota(cuota, fecha) !== 'PAGADA',
            )
            .map((cuota) => cuota.idPasajero),
        );
        idsFiltrados = idsFiltrados.filter((id) => conCuotaEnElMes.has(id));
      }
      if (estadosInfo) {
        const calculadas = await this.completitudDe(idsFiltrados);
        idsFiltrados = idsFiltrados.filter((id) => {
          const estado = calculadas.get(id)?.estadoInfo;
          return estado !== undefined && estadosInfo.includes(estado);
        });
        completitudes = calculadas;
      }

      total = idsFiltrados.length;
      this.validarTopeImpresion(query, total);
      const pagina = idsFiltrados.slice((page - 1) * limit, page * limit);
      const encontrados = pagina.length
        ? await this.pasajerosRepository.find({
            select: LISTADO_SELECT,
            relations: { institucion: true },
            where: { idPasajero: In(pagina) },
          })
        : [];
      const porId = new Map(
        encontrados.map((pasajero) => [pasajero.idPasajero, pasajero]),
      );
      items = pagina
        .map((id) => porId.get(id))
        .filter((pasajero) => pasajero !== undefined);
    }

    const meses = morosidadPorPasajero(cuotas, fecha);
    completitudes ??= await this.completitudDe(
      items.map((pasajero) => pasajero.idPasajero),
    );
    const listado: PasajeroListado[] = items.map((pasajero) => ({
      ...pasajero,
      ...(completitudes.get(pasajero.idPasajero) ?? {
        estadoInfo: 'INCOMPLETA',
        camposFaltantes: [],
      }),
      ...resumenMorosidad(meses.get(pasajero.idPasajero) ?? 0),
      ...(mes
        ? {
            pagosDelMes: cuotas
              .filter(
                (cuota) =>
                  cuota.idPasajero === pasajero.idPasajero &&
                  cuota.fechaVencimiento.startsWith(mes),
              )
              .map((cuota) => cuotaDelMes(cuota, fecha)),
          }
        : {}),
    }));

    const respuesta = { items: listado, total, page: page, limit: limit };
    if (!mes) return respuesta;

    // Totales del mes de todos los pasajeros filtrados, no solo de la página
    const incluidos = new Set(idsFiltrados);
    const delMes = cuotas.filter(
      (cuota) =>
        incluidos.has(cuota.idPasajero) &&
        cuota.fechaVencimiento.startsWith(mes),
    );
    const esperado = delMes.reduce(
      (suma, cuota) => suma + aCentavos(cuota.monto),
      0,
    );
    const cobrado = delMes.reduce(
      (suma, cuota) => suma + aCentavos(cuota.aplicado),
      0,
    );

    return {
      ...respuesta,
      totalMes: {
        esperado: deCentavos(esperado),
        cobrado: deCentavos(cobrado),
        pendiente: deCentavos(esperado - cobrado),
      },
    };
  }

  private cuotasDe(idsPasajeros: number[]) {
    return idsPasajeros.length
      ? this.morosidadService.cuotasAplicadas({ idsPasajeros })
      : Promise.resolve([]);
  }

  // Mejor un error claro que un listado impreso cortado sin aviso
  private validarTopeImpresion(query: PasajerosQueryDto, total: number) {
    if (query.todos && total > TOPE_IMPRESION) {
      throw new BadRequestException(
        `Hay ${total} pasajeros con esos filtros y se pueden imprimir hasta ${TOPE_IMPRESION}: agregá filtros`,
      );
    }
  }

  // estadoInfo pedido en la query, con soloIncompletos aplicado. undefined = sin filtro.
  private estadosInfoPedidos(
    query: PasajerosQueryDto,
  ): EstadoInfo[] | undefined {
    let estados = query.estadoInfo?.length
      ? (query.estadoInfo as EstadoInfo[])
      : undefined;
    if (query.soloIncompletos) {
      estados = (estados ?? [...ESTADOS_INFO]).filter(
        (estado) => estado !== 'COMPLETA',
      );
    }
    return estados;
  }

  // Se consulta aparte del listado porque necesita alergia, dieta y los contactos,
  // que el listado no devuelve
  private async completitudDe(ids: number[]) {
    if (!ids.length) return new Map<number, Completitud>();

    const pasajeros = await this.pasajerosRepository.find({
      select: COMPLETITUD_SELECT,
      relations: { contactos: true },
      where: { idPasajero: In(ids) },
    });

    return new Map(
      pasajeros.map((pasajero) => [pasajero.idPasajero, completitud(pasajero)]),
    );
  }

  // Pasajeros de una institucion, sin alergia ni dieta
  getByInstitucion(idInstitucion: number, incluirBajas = false) {
    return this.pasajerosRepository.find({
      select: LISTADO_SELECT,
      where: { idInstitucion, ...(incluirBajas ? {} : { estado: 'A' }) },
      order: { apellido: 'ASC', nombres: 'ASC' },
    });
  }

  async getById(id: number) {
    const item = await this.pasajerosRepository.findOne({
      where: { idPasajero: id },
      relations: {
        pasaporte: { paisEmisor: true },
        institucion: true,
        provincia: true,
        ciudad: true,
        inscripciones: {
          viaje: {
            programa: true,
            vueloInternacionalIda: true,
            vueloInternacionalVuelta: true,
            vueloNacionalIda: true,
            vueloNacionalVuelta: true,
          },
        },
        pagos: true,
        contactos: true,
      },
      order: { pagos: { fechaPago: 'ASC' }, contactos: { idContacto: 'ASC' } },
    });

    if (!item) {
      throw new NotFoundException(`Pasajero con id ${id} no encontrado`);
    }

    // Se expone como lista de viajes (sin la fila intermedia), del mas reciente al mas viejo
    const { inscripciones, contactos, ...pasajero } = item;
    const viajes = inscripciones
      .map((inscripcion) => inscripcion.viaje)
      .sort((a, b) => b.fechaSalida.localeCompare(a.fechaSalida));

    // Estado de cuenta de cada viaje y morosidad (la peor), con una sola consulta
    const fecha = hoy();
    const cuotas = await this.morosidadService.cuotasAplicadas({
      idsPasajeros: [id],
    });
    const morosidad = resumenMorosidad(
      morosidadPorPasajero(cuotas, fecha).get(id) ?? 0,
    );
    const estadoCuenta = {
      moneda: MONEDA,
      inscripciones: saldosPorInscripcion(cuotas, fecha),
    };

    // Solo los contactos activos. Se filtra aca: un where sobre la relacion
    // dejaria afuera al pasajero que no tiene contactos.
    return {
      ...pasajero,
      ...completitud(item),
      ...morosidad,
      estadoCuenta,
      viajes,
      contactos: contactos.filter((contacto) => contacto.estado === 'A'),
    };
  }

  async create(dto: CreatePasajeroDto) {
    this.validarFechaNacimiento(dto.fechaNacimiento);

    const pasajero = this.pasajerosRepository.create({ ...dto, estado: 'A' });
    return this.pasajerosRepository.save(pasajero);
  }

  async update(id: number, dto: UpdatePasajeroDto) {
    const item = await this.pasajerosRepository.findOneBy({ idPasajero: id });
    if (!item) {
      throw new NotFoundException(`Pasajero con id ${id} no encontrado`);
    }

    if (dto.fechaNacimiento) this.validarFechaNacimiento(dto.fechaNacimiento);

    return this.pasajerosRepository.save(
      this.pasajerosRepository.merge(item, dto),
    );
  }

  private validarFechaNacimiento(fecha: string) {
    if (fecha > hoy()) {
      throw new BadRequestException('fechaNacimiento no puede ser futura');
    }
  }
}
