import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CuotasViajeService } from './cuotas-viaje.service';
import { CuotasViajeEntity } from './cuotas-viaje.entity';
import { MorosidadService } from './morosidad.service';
import { ViajesEntity } from '../viajes/viajes.entity';
import { ViajesPasajerosEntity } from '../viajes-pasajeros/viajes-pasajeros.entity';
import { PagosEntity } from '../pagos/pagos.entity';

describe('CuotasViajeService', () => {
  let service: CuotasViajeService;

  type Cuota = Partial<CuotasViajeEntity>;
  const cuotasRepository = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
    create: jest.fn((datos: Cuota) => datos),
    merge: jest.fn((item: Cuota, datos: Cuota) => ({ ...item, ...datos })),
    save: jest.fn((datos: Cuota | Cuota[]) => Promise.resolve(datos)),
  };
  const viajesRepository = { findOne: jest.fn() };
  const viajesPasajerosRepository = { existsBy: jest.fn() };
  const pagosRepository = { createQueryBuilder: jest.fn() };
  const morosidadService = { cuotasAplicadas: jest.fn() };

  const viaje = { idViaje: 1, programa: { montoTotalViaje: '7000.00' } };

  beforeEach(async () => {
    jest.clearAllMocks();
    viajesRepository.findOne.mockResolvedValue(viaje);
    cuotasRepository.find.mockResolvedValue([]);

    const moduleRef = await Test.createTestingModule({
      providers: [
        CuotasViajeService,
        {
          provide: getRepositoryToken(CuotasViajeEntity),
          useValue: cuotasRepository,
        },
        {
          provide: getRepositoryToken(ViajesEntity),
          useValue: viajesRepository,
        },
        {
          provide: getRepositoryToken(ViajesPasajerosEntity),
          useValue: viajesPasajerosRepository,
        },
        { provide: getRepositoryToken(PagosEntity), useValue: pagosRepository },
        { provide: MorosidadService, useValue: morosidadService },
      ],
    }).compile();

    service = moduleRef.get(CuotasViajeService);
  });

  describe('getPlan', () => {
    it('avisa si las cuotas activas no suman el monto del programa', async () => {
      cuotasRepository.find.mockResolvedValue([
        { numeroCuota: 1, monto: '1500.00', estado: 'A' },
        { numeroCuota: 2, monto: '500.00', estado: 'A' },
        { numeroCuota: 3, monto: '9999.00', estado: 'B' },
      ]);

      const plan = await service.getPlan(1, true);

      expect(plan.totalPlan).toBe('2000.00');
      expect(plan.advertencias).toEqual([
        'Las cuotas suman 2000.00 y el monto total del programa es 7000.00',
      ]);
    });

    it('devuelve 404 si el viaje no existe', async () => {
      viajesRepository.findOne.mockResolvedValue(null);

      await expect(service.getPlan(99)).rejects.toThrow(
        new NotFoundException('Viaje con id 99 no encontrado'),
      );
    });
  });

  describe('generar', () => {
    it('arma las cuotas con vencimientos mensuales y el resto en partes iguales', async () => {
      cuotasRepository.existsBy.mockResolvedValue(false);

      await service.generar(1, {
        cantidadCuotas: 12,
        montoPrimeraCuota: '1500.00',
        fechaPrimerVencimiento: '2026-04-10',
      });

      const guardadas = cuotasRepository.save.mock.calls[0][0];
      expect(guardadas).toHaveLength(12);
      expect(guardadas[0]).toEqual({
        idViaje: 1,
        numeroCuota: 1,
        monto: '1500.00',
        fechaVencimiento: '2026-04-10',
        estado: 'A',
      });
      expect(guardadas[11]).toEqual({
        idViaje: 1,
        numeroCuota: 12,
        monto: '500.00',
        fechaVencimiento: '2027-03-10',
        estado: 'A',
      });
    });

    it('no pisa un plan existente', async () => {
      cuotasRepository.existsBy.mockResolvedValue(true);

      await expect(
        service.generar(1, {
          cantidadCuotas: 3,
          montoPrimeraCuota: '1000.00',
          fechaPrimerVencimiento: '2026-04-10',
        }),
      ).rejects.toThrow(ConflictException);
      expect(cuotasRepository.save).not.toHaveBeenCalled();
    });

    it('rechaza una primera cuota que no deja saldo para las demás', async () => {
      cuotasRepository.existsBy.mockResolvedValue(false);

      await expect(
        service.generar(1, {
          cantidadCuotas: 3,
          montoPrimeraCuota: '7000.00',
          fechaPrimerVencimiento: '2026-04-10',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('devuelve 404 si la cuota es de otro viaje', async () => {
      cuotasRepository.findOneBy.mockResolvedValue(null);

      await expect(service.update(2, 5, { estado: 'B' })).rejects.toThrow(
        NotFoundException,
      );
      expect(cuotasRepository.findOneBy).toHaveBeenCalledWith({
        idCuota: 5,
        idViaje: 2,
      });
    });
  });

  describe('estadoCuenta', () => {
    it('devuelve 404 si el pasajero no está en el viaje', async () => {
      viajesPasajerosRepository.existsBy.mockResolvedValue(false);

      await expect(service.estadoCuenta(1, 99)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('marca cada cuota y calcula saldo y alerta', async () => {
      viajesPasajerosRepository.existsBy.mockResolvedValue(true);
      morosidadService.cuotasAplicadas.mockResolvedValue([
        {
          idCuota: 1,
          numeroCuota: 1,
          monto: '1500.00',
          fechaVencimiento: '2026-04-10',
          aplicado: '1500.00',
        },
        {
          idCuota: 2,
          numeroCuota: 2,
          monto: '500.00',
          fechaVencimiento: '2026-05-10',
          aplicado: '200.00',
        },
        {
          idCuota: 3,
          numeroCuota: 3,
          monto: '500.00',
          fechaVencimiento: '2026-12-10',
          aplicado: '0.00',
        },
      ]);
      pagosRepository.createQueryBuilder.mockReturnValue({
        select: () => ({
          where: () => ({
            getRawOne: () => Promise.resolve({ total: '1700.00' }),
          }),
        }),
      });

      const estado = await service.estadoCuenta(1, 145, '2026-11-30');

      expect(estado.cuotas.map((cuota) => cuota.estado)).toEqual([
        'PAGADA',
        'VENCIDA',
        'PENDIENTE',
      ]);
      expect(estado.cuotas[1].saldo).toBe('300.00');
      expect(estado.totalPlan).toBe('2500.00');
      expect(estado.saldo).toBe('800.00');
      expect(estado.moneda).toBe('GBP');
      expect(estado.mesesAdeudados).toBe(1);
      expect(estado.alertaMorosidad).toBe('AMARILLO');
    });
  });
});
