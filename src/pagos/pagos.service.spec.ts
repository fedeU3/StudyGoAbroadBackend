import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PagosService } from './pagos.service';
import { PagosEntity } from './pagos.entity';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';
import { ViajesPasajerosEntity } from '../viajes-pasajeros/viajes-pasajeros.entity';
import { CreatePagoDto } from './dto/create-pago.dto';

describe('PagosService', () => {
  let service: PagosService;

  type Pago = Partial<PagosEntity>;
  const pagosRepository = {
    findOneBy: jest.fn(),
    create: jest.fn((datos: Pago) => datos),
    save: jest.fn((datos: Pago) => Promise.resolve(datos)),
  };
  const pasajerosRepository = { findOneBy: jest.fn() };
  const viajesPasajerosRepository = { existsBy: jest.fn() };

  const dto: CreatePagoDto = { idViaje: 1, idMedioDePago: 2, montoAbonado: '1500.00', fechaPago: '2026-11-05T10:00:00' };

  beforeEach(async () => {
    jest.clearAllMocks();
    pasajerosRepository.findOneBy.mockResolvedValue({ idPasajero: 144 });

    const moduleRef = await Test.createTestingModule({
      providers: [
        PagosService,
        { provide: getRepositoryToken(PagosEntity), useValue: pagosRepository },
        { provide: getRepositoryToken(PasajerosEntity), useValue: pasajerosRepository },
        { provide: getRepositoryToken(ViajesPasajerosEntity), useValue: viajesPasajerosRepository },
      ],
    }).compile();

    service = moduleRef.get(PagosService);
  });

  describe('create', () => {
    it('guarda el pago de la inscripción con su medio de pago', async () => {
      viajesPasajerosRepository.existsBy.mockResolvedValue(true);

      const pago = await service.create(144, dto);

      expect(viajesPasajerosRepository.existsBy).toHaveBeenCalledWith({ idPasajero: 144, idViaje: 1 });
      expect(pago).toMatchObject({ idPasajero: 144, idViaje: 1, idMedioDePago: 2, montoAbonado: '1500.00' });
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

      await expect(service.create(144, { ...dto, fechaPago: '2999-01-01T00:00:00' })).rejects.toThrow(BadRequestException);
    });

    it('devuelve 404 si el pasajero no existe', async () => {
      pasajerosRepository.findOneBy.mockResolvedValue(null);

      await expect(service.create(999, dto)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('asigna el viaje a un pago viejo validando la inscripción', async () => {
      pagosRepository.findOneBy.mockResolvedValue({ idPago: 5, idPasajero: 144, idViaje: null, montoAbonado: '100.00' });
      viajesPasajerosRepository.existsBy.mockResolvedValue(true);

      const pago = await service.update(5, { idViaje: 1 });

      expect(pago.idViaje).toBe(1);
    });
  });
});
