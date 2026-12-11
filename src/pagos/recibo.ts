import { aCentavos, deCentavos } from '../cuotas-viaje/morosidad';

// Cálculo del recibo de un pago. Función pura: no toca la base.
//
// Los pagos de una inscripción se aplican a las cuotas activas del viaje en cascada,
// por orden de vencimiento. Para el recibo se toma lo abonado antes de este pago
// (pagos anteriores por fecha) y se ve qué parte de cada cuota cubre este pago.

export interface CuotaPlan {
  idCuota: number;
  numeroCuota: number;
  monto: string;
  fechaVencimiento: string;
}

export function aplicarPago(
  cuotas: CuotaPlan[],
  abonadoAntes: string,
  montoPago: string,
) {
  const antes = aCentavos(abonadoAntes);
  const despues = antes + aCentavos(montoPago);

  let acumulado = 0;
  const cuotasCubiertas: (CuotaPlan & {
    aplicado: string;
    saldoCuota: string;
  })[] = [];
  for (const cuota of cuotas) {
    const desde = acumulado;
    const monto = aCentavos(cuota.monto);
    acumulado += monto;

    // Parte de la cuota que ya cubrían los pagos anteriores y parte que cubre con este
    const cubiertoAntes = Math.min(Math.max(antes - desde, 0), monto);
    const cubiertoDespues = Math.min(Math.max(despues - desde, 0), monto);
    if (cubiertoDespues > cubiertoAntes) {
      cuotasCubiertas.push({
        ...cuota,
        aplicado: deCentavos(cubiertoDespues - cubiertoAntes),
        saldoCuota: deCentavos(monto - cubiertoDespues),
      });
    }
  }

  return {
    cuotasCubiertas,
    totalPlan: deCentavos(acumulado),
    totalAbonado: deCentavos(despues),
    saldo: deCentavos(Math.max(acumulado - despues, 0)),
  };
}

export type CuotaCubierta = ReturnType<
  typeof aplicarPago
>['cuotasCubiertas'][number];

// Cuotas que cubre cada pago de una misma inscripción (pasajero + viaje).
// `pagos` tiene que venir completo y en el orden en que se aplican (fecha y, a igual fecha, id):
// cada pago se aplica después de todos los anteriores.
export function cuotasCubiertasPorPago(
  cuotas: CuotaPlan[],
  pagos: { idPago: number; montoAbonado: string }[],
): Map<number, CuotaCubierta[]> {
  const resultado = new Map<number, CuotaCubierta[]>();
  let abonado = 0;
  for (const pago of pagos) {
    const { cuotasCubiertas } = aplicarPago(
      cuotas,
      deCentavos(abonado),
      pago.montoAbonado,
    );
    resultado.set(pago.idPago, cuotasCubiertas);
    abonado += aCentavos(pago.montoAbonado);
  }
  return resultado;
}
