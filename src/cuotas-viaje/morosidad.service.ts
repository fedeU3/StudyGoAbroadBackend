import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { hoy } from '../common/validators/formats';
import {
  AlertaMorosidad,
  CuotaAplicada,
  MONEDA,
  SaldoInscripcion,
  aCentavos,
  alertaDe,
  deCentavos,
  morosidadPorPasajero,
  resumenMorosidad,
  saldosPorInscripcion,
} from './morosidad';

export interface SaldoPasajero extends SaldoInscripcion {
  nombres: string;
  apellido: string;
}

// Por cada inscripción (pasajero + viaje), cada cuota activa del viaje con lo que
// se le aplicó de los pagos. Los pagos se aplican por orden de vencimiento: a una
// cuota le toca lo que quede del total abonado después de cubrir las anteriores.
// Los pagos sin viaje (cargados antes del plan de cuotas) no cuentan.
const CUOTAS_APLICADAS_SQL = `
  WITH pagado AS (
    SELECT "IdPasajero", "IdViaje", SUM("MontoAbonado") AS total
    FROM "Pagos"
    WHERE "IdViaje" IS NOT NULL
    GROUP BY "IdPasajero", "IdViaje"
  ),
  plan AS (
    SELECT vp."IdPasajero", vp."IdViaje", c."IdCuota", c."NumeroCuota", c."Monto", c."FechaVencimiento",
           SUM(c."Monto") OVER (
             PARTITION BY vp."IdPasajero", vp."IdViaje"
             ORDER BY c."FechaVencimiento", c."NumeroCuota"
           ) AS acumulado
    FROM "ViajesPasajeros" vp
    JOIN "CuotasViaje" c ON c."IdViaje" = vp."IdViaje" AND c."Estado" = 'A'
    WHERE ($1::int[] IS NULL OR vp."IdPasajero" = ANY($1::int[]))
      AND ($2::int IS NULL OR vp."IdViaje" = $2::int)
  )
  SELECT plan."IdPasajero" AS "idPasajero",
         plan."IdViaje" AS "idViaje",
         pr."NombrePrograma" AS "nombrePrograma",
         plan."IdCuota" AS "idCuota",
         plan."NumeroCuota" AS "numeroCuota",
         plan."Monto"::text AS "monto",
         to_char(plan."FechaVencimiento", 'YYYY-MM-DD') AS "fechaVencimiento",
         GREATEST(LEAST(plan."Monto", COALESCE(p.total, 0) - (plan.acumulado - plan."Monto")), 0)::numeric(15, 2)::text AS "aplicado"
  FROM plan
  JOIN "Viajes" v ON v."IdViaje" = plan."IdViaje"
  JOIN "Programa" pr ON pr."IdPrograma" = v."IdPrograma"
  LEFT JOIN pagado p ON p."IdPasajero" = plan."IdPasajero" AND p."IdViaje" = plan."IdViaje"
  ORDER BY plan."IdPasajero", plan."IdViaje", plan."FechaVencimiento", plan."NumeroCuota"`;

@Injectable()
export class MorosidadService {
  constructor(private readonly dataSource: DataSource) { }

  // Sin filtros trae todas las inscripciones con plan de cuotas
  cuotasAplicadas(filtro: { idsPasajeros?: number[]; idViaje?: number } = {}): Promise<CuotaAplicada[]> {
    return this.dataSource.query<CuotaAplicada[]>(CUOTAS_APLICADAS_SQL, [filtro.idsPasajeros ?? null, filtro.idViaje ?? null]);
  }

  // Morosidad de cada pasajero pedido. Los que no tienen plan de cuotas están al día.
  async porPasajero(idsPasajeros: number[], fecha = hoy()) {
    const resultado = new Map<number, { mesesAdeudados: number; alertaMorosidad: AlertaMorosidad }>();
    if (!idsPasajeros.length) return resultado;

    const meses = morosidadPorPasajero(await this.cuotasAplicadas({ idsPasajeros }), fecha);
    for (const id of idsPasajeros) resultado.set(id, resumenMorosidad(meses.get(id) ?? 0));

    return resultado;
  }

  // Saldo de cada inscripción de pasajeros activos (incluye las que están saldadas)
  async saldosPasajerosActivos(fecha = hoy()): Promise<SaldoPasajero[]> {
    const activos = await this.dataSource.query<{ idPasajero: number; nombres: string; apellido: string }[]>(
      `SELECT "IdPasajero" AS "idPasajero", "Nombres" AS "nombres", "Apellido" AS "apellido"
       FROM "Pasajeros" WHERE "Estado" = 'A'`,
    );
    const porId = new Map(activos.map((pasajero) => [pasajero.idPasajero, pasajero]));

    return saldosPorInscripcion(await this.cuotasAplicadas(), fecha).flatMap((saldo) => {
      const pasajero = porId.get(saldo.idPasajero);
      return pasajero ? [{ ...saldo, nombres: pasajero.nombres, apellido: pasajero.apellido }] : [];
    });
  }

  // Indicadores de cobranza del dashboard: alertas por pasajero y saldo total adeudado
  async resumen(fecha = hoy()) {
    const saldos = await this.saldosPasajerosActivos(fecha);

    // Por pasajero cuenta la peor de sus inscripciones
    const peor = new Map<number, number>();
    for (const { idPasajero, mesesAdeudados } of saldos) {
      peor.set(idPasajero, Math.max(peor.get(idPasajero) ?? 0, mesesAdeudados));
    }
    const alertas = [...peor.values()].map(alertaDe);

    return {
      morosidad: {
        amarillo: alertas.filter((alerta) => alerta === 'AMARILLO').length,
        rojo: alertas.filter((alerta) => alerta === 'ROJO').length,
      },
      saldoPendiente: {
        total: deCentavos(saldos.reduce((suma, saldo) => suma + aCentavos(saldo.saldo), 0)),
        vencido: deCentavos(saldos.reduce((suma, saldo) => suma + aCentavos(saldo.saldoVencido), 0)),
        moneda: MONEDA,
      },
    };
  }
}
