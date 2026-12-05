import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ContactosPasajeroService } from './contactos-pasajero.service';
import { ContactosPasajeroEntity } from './contactos-pasajero.entity';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';

describe('ContactosPasajeroService', () => {
  let service: ContactosPasajeroService;

  type Contacto = Partial<ContactosPasajeroEntity>;
  const contactosRepository = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn((datos: Contacto) => datos),
    merge: jest.fn((item: Contacto, datos: Contacto) => ({
      ...item,
      ...datos,
    })),
    save: jest.fn((item: Contacto) => Promise.resolve(item)),
  };
  const pasajerosRepository = { existsBy: jest.fn() };

  const dto = {
    tipo: 'MADRE',
    nombres: 'Ana',
    apellido: 'Pérez',
    celular: '+5493815550000',
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ContactosPasajeroService,
        {
          provide: getRepositoryToken(ContactosPasajeroEntity),
          useValue: contactosRepository,
        },
        {
          provide: getRepositoryToken(PasajerosEntity),
          useValue: pasajerosRepository,
        },
      ],
    }).compile();

    service = moduleRef.get(ContactosPasajeroService);
  });

  describe('getByPasajero', () => {
    it('por defecto trae solo los contactos activos', async () => {
      pasajerosRepository.existsBy.mockResolvedValue(true);
      contactosRepository.find.mockResolvedValue([]);

      await service.getByPasajero(144);

      expect(contactosRepository.find).toHaveBeenCalledWith({
        where: { idPasajero: 144, estado: 'A' },
        order: { idContacto: 'ASC' },
      });
    });

    it('con incluirBajas no filtra por estado', async () => {
      pasajerosRepository.existsBy.mockResolvedValue(true);
      contactosRepository.find.mockResolvedValue([]);

      await service.getByPasajero(144, true);

      expect(contactosRepository.find).toHaveBeenCalledWith({
        where: { idPasajero: 144 },
        order: { idContacto: 'ASC' },
      });
    });

    it('devuelve 404 si el pasajero no existe', async () => {
      pasajerosRepository.existsBy.mockResolvedValue(false);

      await expect(service.getByPasajero(999)).rejects.toThrow(
        new NotFoundException('Pasajero con id 999 no encontrado'),
      );
      expect(contactosRepository.find).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('crea el contacto activo y asociado al pasajero de la ruta', async () => {
      pasajerosRepository.existsBy.mockResolvedValue(true);

      const creado = await service.create(144, dto);

      expect(creado).toEqual({ ...dto, idPasajero: 144, estado: 'A' });
    });

    it('devuelve 404 si el pasajero no existe', async () => {
      pasajerosRepository.existsBy.mockResolvedValue(false);

      await expect(service.create(999, dto)).rejects.toThrow(NotFoundException);
      expect(contactosRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('busca el contacto dentro del pasajero y aplica los cambios', async () => {
      contactosRepository.findOneBy.mockResolvedValue({
        idContacto: 1,
        idPasajero: 144,
        ...dto,
        estado: 'A',
      });

      const actualizado = await service.update(144, 1, { estado: 'B' });

      expect(contactosRepository.findOneBy).toHaveBeenCalledWith({
        idContacto: 1,
        idPasajero: 144,
      });
      expect(actualizado.estado).toBe('B');
    });

    it('devuelve 404 si el contacto es de otro pasajero o no existe', async () => {
      contactosRepository.findOneBy.mockResolvedValue(null);

      await expect(
        service.update(145, 1, { celular: '+5493815559999' }),
      ).rejects.toThrow(
        new NotFoundException(
          'Contacto con id 1 no encontrado para el pasajero 145',
        ),
      );
      expect(contactosRepository.save).not.toHaveBeenCalled();
    });
  });
});
