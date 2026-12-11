import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PagosService } from './pagos.service';
import { PagosEntity } from './pagos.entity';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';
import { ViajesPasajerosEntity } from '../viajes-pasajeros/viajes-pasajeros.entity';
import { ViajesEntity } from '../viajes/viajes.entity';
import { CuotasViajeEntity } from '../cuotas-viaje/cuotas-viaje.entity';
import { CreatePagoDto } from './dto/create-pago.dto';

describe('PagosService', () => {
  let service: PagosService;

  type Pago = Partial<PagosEntity>;
  const pagosRepository = {
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn((datos: Pago) => datos),
    save: jest.fn((datos: Pago) => Promise.resolve(datos)),
    createQueryBuilder: jest.fn(),
  };
  const pasajerosRepository = { findOneBy: jest.fn() };
  const viajesPasajerosRepository = { existsBy: jest.fn() };
  const viajesRepository = { findOne: jest.fn() };
  const cuotasRepository = { find: jest.fn() };

  const dto: CreatePagoDto = {
    idViaje: 1,
    idMedioDePago: 2,
    montoAbonado: '1500.00',
    fechaPago: '2026-11-05T10:00:00',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    pasajerosRepository.findOneBy.mockResolvedValue({ idPasajero: 144 });

    const moduleRef = await Test.createTestingModule({
      providers: [
        PagosService,
        { provide: getRepositoryToken(PagosEntity), useValue: pagosRepository },
        {
          provide: getRepositoryToken(PasajerosEntity),
          useValue: pasajerosRepository,
        },
        {
          provide: getRepositoryToken(ViajesPasajerosEntity),
          useValue: viajesPasajerosRepository,
        },
        {
          provide: getRepositoryToken(ViajesEntity),
          useValue: viajesRepository,
        },
        {
          provide: getRepositoryToken(CuotasViajeEntity),
          useValue: cuotasRepository,
        },
      ],
    }).compile();

    service = moduleRef.get(PagosService);
  });

  describe('create', () => {
    it('guarda el pago de la inscripción con su medio de pago', async () => {
      viajesPasajerosRepository.existsBy.mockResolvedValue(true);

      const pago = await service.create(144, dto);

      expect(viajesPasajerosRepository.existsBy).toHaveBeenCalledWith({
        idPasajero: 144,
        idViaje: 1,
      });
      expect(pago).toMatchObject({
        idPasajero: 144,
        idViaje: 1,
        idMedioDePago: 2,
        montoAbonado: '1500.00',
      });
    });

    it('rechaza un viaje en el que el pasajero no está', async () => {
      viajesPasajerosRepository.existsBy.mockResolvedValue(false);

      await expect(service.create(144, dto)).rejects.toThrow(
        new BadRequestException('El pasajero con id 144 no está en el viaje 1'),
      );
      expect(pagosRepository.save).not.toHaveBeenCalled();
    });

    it('rechaza una fecha futura', async () => {
      viajesPasajerosRepository.existsBy.mockResolvedValue(true);

      await expect(
        service.create(144, { ...dto, fechaPago: '2999-01-01T00:00:00' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('devuelve 404 si el pasajero no existe', async () => {
      pasajerosRepository.findOneBy.mockResolvedValue(null);

      await expect(service.create(999, dto)).rejects.toThrow(NotFoundException);
    });
  });

  describe('getAll', () => {
    it('rechaza un rango de fechas invertido', async () => {
      await expect(
        service.getAll({
          page: 1,
          limit: 20,
          fechaDesde: '2026-11-30',
          fechaHasta: '2026-11-01',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(pagosRepository.createQueryBuilder).not.toHaveBeenCalled();
    });
  });

  describe('getRecibo', () => {
    const pago = (datos: Partial<PagosEntity> = {}) => ({
      idPago: 80,
      idPasajero: 146,
      idViaje: 1 as number | null,
      idMedioDePago: 2,
      montoAbonado: '800.00',
      fechaPago: new Date(2026, 10, 5, 10, 0),
      medioDePago: { idMedioDePago: 2, medioDePago: 'Transferencia' },
      pasajero: {
        idPasajero: 146,
        nombres: 'Clara',
        apellido: 'Scarso Lestard',
        dni: '52880020',
        institucion: { idInstitucion: 3, institucion: 'Colegio Nacional' },
      },
      ...datos,
    });

    // Suma de los pagos anteriores de la inscripción
    interface Builder {
      select: () => Builder;
      where: () => Builder;
      andWhere: jest.Mock<Builder, [string, Record<string, unknown>]>;
      getRawOne: () => Promise<{ total: string }>;
    }
    const mockAbonadoAntes = (total: string) => {
      const builder: Builder = {
        select: () => builder,
        where: () => builder,
        andWhere: jest.fn(() => builder),
        getRawOne: () => Promise.resolve({ total }),
      };
      pagosRepository.createQueryBuilder.mockReturnValue(builder);
      return builder;
    };

    it('arma el recibo con las cuotas que cubre y el saldo después del pago', async () => {
      pagosRepository.findOne.mockResolvedValue(pago());
      viajesRepository.findOne.mockResolvedValue({
        idViaje: 1,
        fechaSalida: '2027-07-10',
        programa: { idPrograma: 4, nombrePrograma: 'Study and Travel Miami' },
      });
      cuotasRepository.find.mockResolvedValue([
        {
          idCuota: 1,
          numeroCuota: 1,
          monto: '1500.00',
          fechaVencimiento: '2026-04-10',
          estado: 'A',
        },
        {
          idCuota: 2,
          numeroCuota: 2,
          monto: '500.00',
          fechaVencimiento: '2026-05-10',
          estado: 'A',
        },
        {
          idCuota: 3,
          numeroCuota: 3,
          monto: '500.00',
          fechaVencimiento: '2026-06-10',
          estado: 'A',
        },
      ]);
      const builder = mockAbonadoAntes('1700.00');

      const recibo = await service.getRecibo(80);

      expect(recibo).toMatchObject({
        numeroRecibo: 80,
        montoAbonado: '800.00',
        moneda: 'GBP',
        medioDePago: { medioDePago: 'Transferencia' },
        pasajero: {
          apellido: 'Scarso Lestard',
          dni: '52880020',
          institucion: { institucion: 'Colegio Nacional' },
        },
        viaje: {
          idViaje: 1,
          programa: { nombrePrograma: 'Study and Travel Miami' },
        },
        estadoCuenta: {
          totalPlan: '2500.00',
          totalAbonado: '2500.00',
          saldo: '0.00',
        },
      });
      expect(
        recibo.cuotasCubiertas.map(({ numeroCuota, aplicado }) => [
          numeroCuota,
          aplicado,
        ]),
      ).toEqual([
        [2, '300.00'],
        [3, '500.00'],
      ]);
      // Solo cuentan los pagos anteriores a este
      expect(builder.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('pago.fechaPago <'),
        {
          fecha: pago().fechaPago,
          idPago: 80,
        },
      );
      expect(cuotasRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { idViaje: 1, estado: 'A' } }),
      );
    });

    it('un pago sin viaje (anterior al plan de cuotas) sale sin cuotas ni saldo', async () => {
      pagosRepository.findOne.mockResolvedValue(pago({ idViaje: null }));

      const recibo = await service.getRecibo(80);

      expect(recibo).toMatchObject({
        numeroRecibo: 80,
        viaje: null,
        cuotasCubiertas: [],
        estadoCuenta: null,
      });
      expect(cuotasRepository.find).not.toHaveBeenCalled();
    });

    it('devuelve 404 si el pago no existe', async () => {
      pagosRepository.findOne.mockResolvedValue(null);

      await expect(service.getRecibo(999)).rejects.toThrow(
        new NotFoundException('Pago con id 999 no encontrado'),
      );
    });
  });

  describe('update', () => {
    it('asigna el viaje a un pago viejo validando la inscripción', async () => {
      pagosRepository.findOneBy.mockResolvedValue({
        idPago: 5,
        idPasajero: 144,
        idViaje: null,
        montoAbonado: '100.00',
      });
      viajesPasajerosRepository.existsBy.mockResolvedValue(true);

      const pago = await service.update(5, { idViaje: 1 });

      expect(pago.idViaje).toBe(1);
    });
  });
});
