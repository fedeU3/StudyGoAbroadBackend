import { aplicarPago, cuotasCubiertasPorPago } from './recibo';

// Plan de 1500 + 3 × 500 = 3000
const PLAN = [
  {
    idCuota: 1,
    numeroCuota: 1,
    monto: '1500.00',
    fechaVencimiento: '2026-04-10',
  },
  {
    idCuota: 2,
    numeroCuota: 2,
    monto: '500.00',
    fechaVencimiento: '2026-05-10',
  },
  {
    idCuota: 3,
    numeroCuota: 3,
    monto: '500.00',
    fechaVencimiento: '2026-06-10',
  },
  {
    idCuota: 4,
    numeroCuota: 4,
    monto: '500.00',
    fechaVencimiento: '2026-07-10',
  },
];

const cubiertas = (resultado: ReturnType<typeof aplicarPago>) =>
  resultado.cuotasCubiertas.map(({ numeroCuota, aplicado, saldoCuota }) => [
    numeroCuota,
    aplicado,
    saldoCuota,
  ]);

describe('aplicarPago', () => {
  it('primer pago: cubre la primera cuota y parte de la segunda', () => {
    const resultado = aplicarPago(PLAN, '0.00', '1700.00');

    expect(cubiertas(resultado)).toEqual([
      [1, '1500.00', '0.00'],
      [2, '200.00', '300.00'],
    ]);
    expect(resultado).toMatchObject({
      totalPlan: '3000.00',
      totalAbonado: '1700.00',
      saldo: '1300.00',
    });
  });

  it('un pago posterior arranca donde dejaron los anteriores', () => {
    const resultado = aplicarPago(PLAN, '1700.00', '800.00');

    expect(cubiertas(resultado)).toEqual([
      [2, '300.00', '0.00'],
      [3, '500.00', '0.00'],
    ]);
    expect(resultado).toMatchObject({
      totalAbonado: '2500.00',
      saldo: '500.00',
    });
  });

  it('pago exacto de una cuota', () => {
    const resultado = aplicarPago(PLAN, '1500.00', '500.00');
    expect(cubiertas(resultado)).toEqual([[2, '500.00', '0.00']]);
  });

  it('el último pago deja el saldo en cero', () => {
    const resultado = aplicarPago(PLAN, '2500.00', '500.00');

    expect(cubiertas(resultado)).toEqual([[4, '500.00', '0.00']]);
    expect(resultado.saldo).toBe('0.00');
  });

  it('sin plan de cuotas no cubre ninguna', () => {
    expect(aplicarPago([], '0.00', '100.00')).toEqual({
      cuotasCubiertas: [],
      totalPlan: '0.00',
      totalAbonado: '100.00',
      saldo: '0.00',
    });
  });
});

describe('cuotasCubiertasPorPago', () => {
  it('aplica cada pago después de los anteriores de la inscripción', () => {
    const porPago = cuotasCubiertasPorPago(PLAN, [
      { idPago: 10, montoAbonado: '1500.00' },
      { idPago: 11, montoAbonado: '700.00' },
      { idPago: 12, montoAbonado: '300.00' },
    ]);

    expect(porPago.get(10)).toEqual([
      expect.objectContaining({
        numeroCuota: 1,
        aplicado: '1500.00',
        saldoCuota: '0.00',
      }),
    ]);
    // 700 = cuota 2 completa + 200 de la cuota 3
    expect(porPago.get(11)).toEqual([
      expect.objectContaining({ numeroCuota: 2, aplicado: '500.00' }),
      expect.objectContaining({
        numeroCuota: 3,
        aplicado: '200.00',
        saldoCuota: '300.00',
      }),
    ]);
    expect(porPago.get(12)).toEqual([
      expect.objectContaining({
        numeroCuota: 3,
        aplicado: '300.00',
        saldoCuota: '0.00',
      }),
    ]);
  });

  it('deja sin cuotas a un pago que excede el plan', () => {
    const porPago = cuotasCubiertasPorPago(PLAN, [
      { idPago: 1, montoAbonado: '3000.00' },
      { idPago: 2, montoAbonado: '100.00' },
    ]);

    expect(porPago.get(1)).toHaveLength(4);
    expect(porPago.get(2)).toEqual([]);
  });
});
