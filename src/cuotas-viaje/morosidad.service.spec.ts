import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { MorosidadService } from './morosidad.service';

describe('MorosidadService', () => {
  let service: MorosidadService;
  const dataSource = { query: jest.fn() };

  // Cuota de prueba ya aplicada: vencida al 2026-11-30 salvo que se indique otra fecha
  const cuota = (
    idPasajero: number,
    idViaje: number,
    monto: string,
    aplicado: string,
    fechaVencimiento = '2026-10-10',
  ) => ({
    idPasajero,
    idViaje,
    nombrePrograma: 'Prueba',
    idCuota: 1,
    numeroCuota: 1,
    monto,
    fechaVencimiento,
    aplicado,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        MorosidadService,
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = moduleRef.get(MorosidadService);
  });

  // Primera consulta: pasajeros activos. Segunda: cuotas aplicadas.
  function mockConsultas(
    activos: number[],
    cuotas: ReturnType<typeof cuota>[],
  ) {
    dataSource.query
      .mockResolvedValueOnce(
        activos.map((idPasajero) => ({
          idPasajero,
          nombres: 'Nombre',
          apellido: `Apellido ${idPasajero}`,
        })),
      )
      .mockResolvedValueOnce(cuotas);
  }

  describe('saldosPasajerosActivos', () => {
    it('deja afuera a los pasajeros dados de baja y agrega el nombre', async () => {
      mockConsultas(
        [1],
        [cuota(1, 1, '500.00', '0.00'), cuota(2, 1, '500.00', '0.00')],
      );

      const saldos = await service.saldosPasajerosActivos('2026-11-30');

      expect(saldos).toHaveLength(1);
      expect(saldos[0]).toMatchObject({
        idPasajero: 1,
        apellido: 'Apellido 1',
        saldo: '500.00',
      });
    });
  });

  describe('resumen', () => {
    it('suma el saldo total y el vencido en libras y cuenta alertas por pasajero', async () => {
      mockConsultas(
        [1, 2, 3],
        [
          // Pasajero 1: una cuota vencida sin pagar y otra futura → amarillo
          cuota(1, 1, '500.00', '0.00'),
          cuota(1, 1, '500.00', '0.00', '2027-01-10'),
          // Pasajero 2: al día en un viaje, cuatro cuotas vencidas en otro → rojo (cuenta la peor)
          cuota(2, 1, '300.00', '300.00'),
          ...Array.from({ length: 4 }, () => cuota(2, 2, '100.00', '0.00')),
          // Pasajero 3: pago parcial de una cuota vencida → amarillo
          cuota(3, 1, '200.00', '50.00'),
        ],
      );

      const resumen = await service.resumen('2026-11-30');

      expect(resumen).toEqual({
        morosidad: { amarillo: 2, rojo: 1 },
        saldoPendiente: { total: '1550.00', vencido: '1050.00', moneda: 'GBP' },
      });
    });

    it('sin planes de cuotas no hay saldo ni alertas', async () => {
      mockConsultas([1, 2], []);

      expect(await service.resumen('2026-11-30')).toEqual({
        morosidad: { amarillo: 0, rojo: 0 },
        saldoPendiente: { total: '0.00', vencido: '0.00', moneda: 'GBP' },
      });
    });
  });
});
