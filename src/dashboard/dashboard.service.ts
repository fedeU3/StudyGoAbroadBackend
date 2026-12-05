import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MorosidadService } from '../cuotas-viaje/morosidad.service';
import { MONEDA, aCentavos, deCentavos } from '../cuotas-viaje/morosidad';
import { SaldosPendientesQueryDto } from './dto/saldos-pendientes-query.dto';

const DIAS_PASAPORTES_POR_VENCER = 180;

@Injectable()
export class DashboardService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly morosidadService: MorosidadService,
  ) {}

  // Todos los indicadores en una sola consulta
  async getResumen() {
    const [fila] = await this.dataSource.query(
      `SELECT
        (SELECT COUNT(*) FROM "Pasajeros" WHERE "Estado" = 'A')::int AS "pasajerosActivos",
        (SELECT COUNT(*) FROM "Programa" WHERE "Estado" = 'A')::int AS "programasDisponibles",
        (SELECT COUNT(*) FROM "Viajes" v
           LEFT JOIN "Vuelos" vu ON vu."IdVuelo" = v."VueloInternacionalIda"
           WHERE COALESCE(vu."Fecha", v."FechaSalida") >= CURRENT_DATE)::int AS "proximosViajes",
        (SELECT COUNT(*) FROM "Vuelos" WHERE "Fecha" >= NOW())::int AS "proximosVuelos",
        (SELECT COUNT(*) FROM "Pagos"
           WHERE "FechaPago" >= date_trunc('month', NOW()))::int AS "pagosMesCantidad",
        (SELECT COALESCE(SUM("MontoAbonado"), 0) FROM "Pagos"
           WHERE "FechaPago" >= date_trunc('month', NOW()))::text AS "pagosMesMonto",
        (SELECT COUNT(*) FROM "Pagos")::int AS "pagosTotalCantidad",
        (SELECT COALESCE(SUM("MontoAbonado"), 0) FROM "Pagos")::text AS "pagosTotalMonto",
        (SELECT COUNT(*) FROM "Pasaportes"
           WHERE "Estado" = 'A'
             AND "FechaVencimiento" <= CURRENT_DATE + $1::int)::int AS "pasaportesPorVencer"`,
      [DIAS_PASAPORTES_POR_VENCER],
    );

    return {
      pasajerosActivos: fila.pasajerosActivos,
      programasDisponibles: fila.programasDisponibles,
      proximosViajes: fila.proximosViajes,
      proximosVuelos: fila.proximosVuelos,
      pagos: {
        mesActual: {
          cantidad: fila.pagosMesCantidad,
          monto: fila.pagosMesMonto,
        },
        total: {
          cantidad: fila.pagosTotalCantidad,
          monto: fila.pagosTotalMonto,
        },
      },
      pasaportesPorVencer: fila.pasaportesPorVencer,
      // morosidad: pasajeros activos con 1 a 3 cuotas vencidas sin pagar (amarillo) o más de 3 (rojo)
      // saldoPendiente: lo que falta cobrar de los planes de cuotas, total y vencido
      ...(await this.morosidadService.resumen()),
    };
  }

  // Inscripciones de pasajeros activos que todavía deben algo. Primero las que tienen
  // más deuda vencida. El saldo se calcula en memoria, así que se filtra y pagina acá.
  async getSaldosPendientes(query: SaldosPendientesQueryDto) {
    const { page, limit, idViaje, alertaMorosidad } = query;
    const pendientes = (await this.morosidadService.saldosPasajerosActivos())
      .filter((saldo) => aCentavos(saldo.saldo) > 0)
      .filter((saldo) => idViaje === undefined || saldo.idViaje === idViaje)
      .filter(
        (saldo) =>
          alertaMorosidad === undefined ||
          saldo.alertaMorosidad === alertaMorosidad,
      )
      .sort(
        (a, b) =>
          aCentavos(b.saldoVencido) - aCentavos(a.saldoVencido) ||
          aCentavos(b.saldo) - aCentavos(a.saldo) ||
          a.apellido.localeCompare(b.apellido) ||
          a.nombres.localeCompare(b.nombres),
      );

    const sumar = (campo: 'saldo' | 'saldoVencido') =>
      deCentavos(
        pendientes.reduce((suma, saldo) => suma + aCentavos(saldo[campo]), 0),
      );

    return {
      items: pendientes.slice((page - 1) * limit, page * limit),
      total: pendientes.length,
      page,
      limit,
      moneda: MONEDA,
      // De todas las inscripciones filtradas, no solo de la página
      totales: { saldo: sumar('saldo'), saldoVencido: sumar('saldoVencido') },
    };
  }
}
