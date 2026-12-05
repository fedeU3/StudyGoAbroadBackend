import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { DashboardService } from './dashboard.service';
import { MorosidadService } from '../cuotas-viaje/morosidad.service';

describe('DashboardService', () => {
  let service: DashboardService;
  const morosidadService = {
    saldosPasajerosActivos: jest.fn(),
    resumen: jest.fn(),
  };

  const saldo = (
    idPasajero: number,
    apellido: string,
    saldoTotal: string,
    saldoVencido: string,
    extra = {},
  ) => ({
    idPasajero,
    idViaje: 1,
    nombrePrograma: 'Prueba',
    nombres: 'Nombre',
    apellido,
    totalPlan: '1000.00',
    totalAbonado: '0.00',
    saldo: saldoTotal,
    saldoVencido,
    mesesAdeudados: saldoVencido === '0.00' ? 0 : 1,
    alertaMorosidad: saldoVencido === '0.00' ? 'AL_DIA' : 'AMARILLO',
    ...extra,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    morosidadService.saldosPasajerosActivos.mockResolvedValue([
      saldo(1, 'Saldado', '0.00', '0.00'),
      saldo(2, 'Gomez', '600.00', '0.00'),
      saldo(3, 'Alvarez', '900.00', '400.00'),
      saldo(4, 'Perez', '800.00', '800.00', {
        idViaje: 2,
        mesesAdeudados: 4,
        alertaMorosidad: 'ROJO',
      }),
      saldo(5, 'Diaz', '900.00', '400.00'),
    ]);

    const moduleRef = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: DataSource, useValue: { query: jest.fn() } },
        { provide: MorosidadService, useValue: morosidadService },
      ],
    }).compile();

    service = moduleRef.get(DashboardService);
  });

  describe('getSaldosPendientes', () => {
    it('lista solo lo que se debe, primero la mayor deuda vencida', async () => {
      const resultado = await service.getSaldosPendientes({
        page: 1,
        limit: 20,
      });

      expect(resultado.items.map((item) => item.apellido)).toEqual([
        'Perez',
        'Alvarez',
        'Diaz',
        'Gomez',
      ]);
      expect(resultado.total).toBe(4);
      expect(resultado.moneda).toBe('GBP');
      expect(resultado.totales).toEqual({
        saldo: '3200.00',
        saldoVencido: '1600.00',
      });
    });

    it('pagina sin perder los totales del filtro completo', async () => {
      const resultado = await service.getSaldosPendientes({
        page: 2,
        limit: 3,
      });

      expect(resultado.items.map((item) => item.apellido)).toEqual(['Gomez']);
      expect(resultado.total).toBe(4);
      expect(resultado.totales.saldo).toBe('3200.00');
    });

    it('filtra por viaje y por alerta', async () => {
      const porViaje = await service.getSaldosPendientes({
        page: 1,
        limit: 20,
        idViaje: 2,
      });
      const porAlerta = await service.getSaldosPendientes({
        page: 1,
        limit: 20,
        alertaMorosidad: 'AMARILLO',
      });

      expect(porViaje.items.map((item) => item.idPasajero)).toEqual([4]);
      expect(porAlerta.items.map((item) => item.idPasajero)).toEqual([3, 5]);
      expect(porAlerta.totales).toEqual({
        saldo: '1800.00',
        saldoVencido: '800.00',
      });
    });
  });
});
