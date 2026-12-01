import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { hoy } from '../common/validators/formats';
import {
  AlertaMorosidad,
  CuotaAplicada,
  alertaDe,
  morosidadPorPasajero,
  resumenMorosidad,
} from './morosidad';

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

  // Pasajeros activos en amarillo y en rojo, para el dashboard
  async contarAlertas(fecha = hoy()) {
    const activos = await this.dataSource.query<{ idPasajero: number }[]>(
      `SELECT "IdPasajero" AS "idPasajero" FROM "Pasajeros" WHERE "Estado" = 'A'`,
    );
    const idsActivos = new Set(activos.map((fila) => fila.idPasajero));
    const meses = morosidadPorPasajero(await this.cuotasAplicadas(), fecha);

    let amarillo = 0;
    let rojo = 0;
    for (const [idPasajero, cantidad] of meses) {
      if (!idsActivos.has(idPasajero)) continue;
      const alerta = alertaDe(cantidad);
      if (alerta === 'AMARILLO') amarillo++;
      if (alerta === 'ROJO') rojo++;
    }

    return { amarillo, rojo };
  }
}
