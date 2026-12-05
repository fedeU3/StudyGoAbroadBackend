// Reglas de morosidad. Funciones puras: no tocan la base, así se testean solas.
//
// Los pagos de una inscripción se aplican a las cuotas activas del viaje por
// orden de vencimiento (eso lo calcula la consulta de MorosidadService, que trae
// cuánto se aplicó a cada cuota). Acá se decide el estado de cada cuota y la alerta.

// Todos los montos del sistema (programas, cuotas y pagos) están en libras esterlinas.
// No hay columna de moneda: se informa en las respuestas de saldos para que el front muestre £.
export const MONEDA = 'GBP';

export const ALERTAS_MOROSIDAD = ['AL_DIA', 'AMARILLO', 'ROJO'] as const;
export type AlertaMorosidad = (typeof ALERTAS_MOROSIDAD)[number];

export type EstadoCuota = 'PAGADA' | 'PARCIAL' | 'PENDIENTE' | 'VENCIDA';

// Cuota de una inscripción con lo que ya se le aplicó de los pagos
export interface CuotaAplicada {
  idPasajero: number;
  idViaje: number;
  nombrePrograma: string;
  idCuota: number;
  numeroCuota: number;
  monto: string;
  fechaVencimiento: string;
  aplicado: string;
}

// 0 cuotas adeudadas: al día. 1 a 3: amarillo. Más de 3: rojo.
export function alertaDe(mesesAdeudados: number): AlertaMorosidad {
  if (mesesAdeudados === 0) return 'AL_DIA';
  return mesesAdeudados <= 3 ? 'AMARILLO' : 'ROJO';
}

// Los montos se suman en centavos enteros para no arrastrar errores de punto flotante
export function aCentavos(monto: string): number {
  return Math.round(Number(monto) * 100);
}

export function deCentavos(centavos: number): string {
  const libras = Math.trunc(centavos / 100);
  return `${libras}.${String(centavos % 100).padStart(2, '0')}`;
}

// Una cuota vence el día de su vencimiento: recién al día siguiente se adeuda
export function estadoCuota(
  cuota: Pick<CuotaAplicada, 'monto' | 'aplicado' | 'fechaVencimiento'>,
  hoy: string,
): EstadoCuota {
  const monto = aCentavos(cuota.monto);
  const aplicado = aCentavos(cuota.aplicado);
  if (aplicado >= monto) return 'PAGADA';
  if (cuota.fechaVencimiento < hoy) return 'VENCIDA';
  return aplicado > 0 ? 'PARCIAL' : 'PENDIENTE';
}

export function saldoCuota(
  cuota: Pick<CuotaAplicada, 'monto' | 'aplicado'>,
): string {
  return deCentavos(aCentavos(cuota.monto) - aCentavos(cuota.aplicado));
}

// Cuotas vencidas a la fecha que el total abonado no llega a cubrir
export function mesesAdeudados(
  cuotas: Pick<CuotaAplicada, 'monto' | 'aplicado' | 'fechaVencimiento'>[],
  hoy: string,
): number {
  return cuotas.filter((cuota) => estadoCuota(cuota, hoy) === 'VENCIDA').length;
}

// Por pasajero se toma la peor de sus inscripciones
export function morosidadPorPasajero(cuotas: CuotaAplicada[], hoy: string) {
  const porInscripcion = new Map<string, CuotaAplicada[]>();
  for (const cuota of cuotas) {
    const clave = `${cuota.idPasajero}-${cuota.idViaje}`;
    porInscripcion.set(clave, [...(porInscripcion.get(clave) ?? []), cuota]);
  }

  const peor = new Map<number, number>();
  for (const cuotasInscripcion of porInscripcion.values()) {
    const { idPasajero } = cuotasInscripcion[0];
    const meses = mesesAdeudados(cuotasInscripcion, hoy);
    peor.set(idPasajero, Math.max(peor.get(idPasajero) ?? 0, meses));
  }

  return peor;
}

// Saldo de una inscripción (pasajero + viaje). totalAbonado es lo que se aplicó de los
// pagos registrados; saldo y saldoVencido son calculados a partir del plan de cuotas.
export interface SaldoInscripcion {
  idPasajero: number;
  idViaje: number;
  nombrePrograma: string;
  totalPlan: string;
  totalAbonado: string;
  saldo: string;
  saldoVencido: string;
  mesesAdeudados: number;
  alertaMorosidad: AlertaMorosidad;
}

// Regla del saldo pendiente: total del plan de cuotas activas del viaje menos lo abonado.
// Como los pagos se aplican en cascada por vencimiento, pagar de más un mes cubre las cuotas siguientes.
// saldoVencido es la parte del saldo que corresponde a cuotas ya vencidas.
export function saldosPorInscripcion(
  cuotas: CuotaAplicada[],
  hoy: string,
): SaldoInscripcion[] {
  const porInscripcion = new Map<string, CuotaAplicada[]>();
  for (const cuota of cuotas) {
    const clave = `${cuota.idPasajero}-${cuota.idViaje}`;
    porInscripcion.set(clave, [...(porInscripcion.get(clave) ?? []), cuota]);
  }

  return [...porInscripcion.values()].map((cuotasInscripcion) => {
    const { idPasajero, idViaje, nombrePrograma } = cuotasInscripcion[0];
    const sumar = (
      lista: CuotaAplicada[],
      valor: (cuota: CuotaAplicada) => number,
    ) => lista.reduce((suma, cuota) => suma + valor(cuota), 0);

    const totalPlan = sumar(cuotasInscripcion, (cuota) =>
      aCentavos(cuota.monto),
    );
    const totalAbonado = sumar(cuotasInscripcion, (cuota) =>
      aCentavos(cuota.aplicado),
    );
    const vencidas = cuotasInscripcion.filter(
      (cuota) => estadoCuota(cuota, hoy) === 'VENCIDA',
    );
    const saldoVencido = sumar(
      vencidas,
      (cuota) => aCentavos(cuota.monto) - aCentavos(cuota.aplicado),
    );

    return {
      idPasajero,
      idViaje,
      nombrePrograma,
      totalPlan: deCentavos(totalPlan),
      totalAbonado: deCentavos(totalAbonado),
      saldo: deCentavos(totalPlan - totalAbonado),
      saldoVencido: deCentavos(saldoVencido),
      ...resumenMorosidad(vencidas.length),
    };
  });
}

// Resultado para un pasajero sin plan de cuotas: está al día
export function resumenMorosidad(meses = 0) {
  return { mesesAdeudados: meses, alertaMorosidad: alertaDe(meses) };
}

// Vencimientos mensuales a partir de una fecha. Si el mes no tiene ese día
// (por ejemplo, 31), se usa el último día del mes.
export function vencimientoMensual(
  primerVencimiento: string,
  mesesDespues: number,
): string {
  const [anio, mes, dia] = primerVencimiento.split('-').map(Number);
  const indice = mes - 1 + mesesDespues;
  const anioFinal = anio + Math.floor(indice / 12);
  const mesFinal = (indice % 12) + 1;
  const ultimoDia = new Date(Date.UTC(anioFinal, mesFinal, 0)).getUTCDate();
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${anioFinal}-${dos(mesFinal)}-${dos(Math.min(dia, ultimoDia))}`;
}

// Reparte lo que queda después de la primera cuota en partes iguales.
// Los centavos que sobran van a la última cuota para que el total cierre exacto.
export function montosDelPlan(
  montoTotal: string,
  montoPrimeraCuota: string,
  cantidadCuotas: number,
): string[] {
  const primera = aCentavos(montoPrimeraCuota);
  if (cantidadCuotas === 1) return [deCentavos(primera)];

  const resto = aCentavos(montoTotal) - primera;
  const restantes = cantidadCuotas - 1;
  const base = Math.floor(resto / restantes);
  const montos = [primera, ...Array<number>(restantes).fill(base)];
  montos[montos.length - 1] += resto - base * restantes;

  return montos.map(deCentavos);
}
