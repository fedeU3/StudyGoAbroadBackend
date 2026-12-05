import {
  CuotaAplicada,
  alertaDe,
  deCentavos,
  estadoCuota,
  mesesAdeudados,
  montosDelPlan,
  morosidadPorPasajero,
  saldosPorInscripcion,
  vencimientoMensual,
} from './morosidad';

// Plan del viaje de prueba del seed: cuota 1 de 1500 y 11 de 500, el 10 de cada mes desde abril 2026
const PLAN = [
  { numeroCuota: 1, monto: '1500.00', fechaVencimiento: '2026-04-10' },
  ...Array.from({ length: 11 }, (_, i) => ({
    numeroCuota: i + 2,
    monto: '500.00',
    fechaVencimiento: vencimientoMensual('2026-05-10', i),
  })),
];

// Reproduce lo que calcula la consulta SQL: los pagos se aplican por orden de vencimiento
function aplicar(
  idPasajero: number,
  idViaje: number,
  totalPagado: number,
): CuotaAplicada[] {
  let resto = Math.round(totalPagado * 100);
  return PLAN.map((cuota, indice) => {
    const monto = Math.round(Number(cuota.monto) * 100);
    const aplicado = Math.min(monto, resto);
    resto -= aplicado;
    return {
      ...cuota,
      idPasajero,
      idViaje,
      nombrePrograma: 'Prueba',
      idCuota: indice + 1,
      aplicado: deCentavos(aplicado),
    };
  });
}

const HOY = '2026-11-30';

describe('morosidad', () => {
  describe('casos del seed poblacional (al 2026-11-30)', () => {
    it.each([
      [144, 5000, 0, 'AL_DIA'],
      [145, 4000, 2, 'AMARILLO'],
      [146, 4200, 2, 'AMARILLO'],
      [147, 1500, 7, 'ROJO'],
      [148, 0, 8, 'ROJO'],
    ])(
      'pasajero %i: pagó %i → %i cuotas adeudadas, %s',
      (id, pagado, meses, alerta) => {
        const cuotas = aplicar(id, 1, pagado);
        expect(mesesAdeudados(cuotas, HOY)).toBe(meses);
        expect(alertaDe(meses)).toBe(alerta);
      },
    );

    it('el pago de 4200 deja la cuota 7 vencida con saldo y la 9 pendiente', () => {
      const cuotas = aplicar(146, 1, 4200);
      expect(cuotas[6].aplicado).toBe('200.00');
      expect(estadoCuota(cuotas[6], HOY)).toBe('VENCIDA');
      expect(estadoCuota(cuotas[8], HOY)).toBe('PENDIENTE');
    });
  });

  describe('estadoCuota', () => {
    const cuota = { monto: '500.00', fechaVencimiento: '2026-12-10' };

    it('el día del vencimiento todavía no está vencida', () => {
      expect(estadoCuota({ ...cuota, aplicado: '0.00' }, '2026-12-10')).toBe(
        'PENDIENTE',
      );
      expect(estadoCuota({ ...cuota, aplicado: '0.00' }, '2026-12-11')).toBe(
        'VENCIDA',
      );
    });

    it('distingue pagada y parcial', () => {
      expect(estadoCuota({ ...cuota, aplicado: '500.00' }, HOY)).toBe('PAGADA');
      expect(estadoCuota({ ...cuota, aplicado: '120.50' }, HOY)).toBe(
        'PARCIAL',
      );
    });
  });

  // Plan de 7000: al 2026-11-30 vencieron las cuotas 1 a 8 (1500 + 7 × 500 = 5000)
  describe('saldosPorInscripcion', () => {
    it.each([
      ['sin pagos', 0, '0.00', '7000.00', '5000.00', 8, 'ROJO'],
      ['pago parcial', 4200, '4200.00', '2800.00', '800.00', 2, 'AMARILLO'],
      ['pago total', 7000, '7000.00', '0.00', '0.00', 0, 'AL_DIA'],
      [
        'cuotas pagadas por adelantado',
        6000,
        '6000.00',
        '1000.00',
        '0.00',
        0,
        'AL_DIA',
      ],
    ])(
      '%s: pagó %i → abonado %s, saldo %s, vencido %s',
      (_, pagado, abonado, saldo, vencido, meses, alerta) => {
        const [resultado] = saldosPorInscripcion(aplicar(1, 1, pagado), HOY);

        expect(resultado).toEqual({
          idPasajero: 1,
          idViaje: 1,
          nombrePrograma: 'Prueba',
          totalPlan: '7000.00',
          totalAbonado: abonado,
          saldo,
          saldoVencido: vencido,
          mesesAdeudados: meses,
          alertaMorosidad: alerta,
        });
      },
    );

    it('devuelve una fila por inscripción', () => {
      const saldos = saldosPorInscripcion(
        [
          ...aplicar(10, 1, 7000),
          ...aplicar(10, 2, 0),
          ...aplicar(11, 1, 1500),
        ],
        HOY,
      );

      expect(
        saldos.map(({ idPasajero, idViaje, saldo }) => [
          idPasajero,
          idViaje,
          saldo,
        ]),
      ).toEqual([
        [10, 1, '0.00'],
        [10, 2, '7000.00'],
        [11, 1, '5500.00'],
      ]);
    });
  });

  it('por pasajero toma la peor de sus inscripciones', () => {
    const cuotas = [...aplicar(10, 1, 5000), ...aplicar(10, 2, 0)];
    expect(morosidadPorPasajero(cuotas, HOY).get(10)).toBe(8);
  });

  describe('alertaDe', () => {
    it.each([
      [0, 'AL_DIA'],
      [1, 'AMARILLO'],
      [3, 'AMARILLO'],
      [4, 'ROJO'],
    ])('%i meses → %s', (meses, alerta) => {
      expect(alertaDe(meses)).toBe(alerta);
    });
  });

  describe('vencimientoMensual', () => {
    it('avanza de mes y de año', () => {
      expect(vencimientoMensual('2026-11-10', 2)).toBe('2027-01-10');
    });

    it('usa el último día cuando el mes es más corto', () => {
      expect(vencimientoMensual('2027-01-31', 1)).toBe('2027-02-28');
      expect(vencimientoMensual('2028-01-31', 1)).toBe('2028-02-29');
    });
  });

  describe('montosDelPlan', () => {
    it('reparte el resto en partes iguales', () => {
      expect(montosDelPlan('7000.00', '1500.00', 12)).toEqual([
        '1500.00',
        ...Array<string>(11).fill('500.00'),
      ]);
    });

    it('los centavos que sobran van a la última cuota', () => {
      const montos = montosDelPlan('1000.00', '100.00', 4);
      expect(montos).toEqual(['100.00', '300.00', '300.00', '300.00']);
      expect(montosDelPlan('1000.00', '0.01', 4)).toEqual([
        '0.01',
        '333.33',
        '333.33',
        '333.33',
      ]);
      expect(montosDelPlan('100.00', '10.00', 4)).toEqual([
        '10.00',
        '30.00',
        '30.00',
        '30.00',
      ]);
      expect(montosDelPlan('100.01', '10.00', 4)).toEqual([
        '10.00',
        '30.00',
        '30.00',
        '30.01',
      ]);
    });

    it('con una sola cuota es el monto de la primera', () => {
      expect(montosDelPlan('7000.00', '7000.00', 1)).toEqual(['7000.00']);
    });
  });
});
