import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ILike } from 'typeorm';
import { VuelosService } from './vuelos.service';
import { VuelosEntity } from './vuelos.entity';
import { CreateVueloDto } from './dto/create-vuelo.dto';

describe('VuelosService', () => {
  let service: VuelosService;

  type Vuelo = Partial<VuelosEntity>;
  const vuelosRepository = {
    findAndCount: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn((datos: Vuelo) => datos),
    merge: jest.fn((item: Vuelo, datos: Vuelo) => ({ ...item, ...datos })),
    save: jest.fn((item: Vuelo) => Promise.resolve(item)),
  };

  const dto: CreateVueloDto = {
    numeroVuelo: 'AR1302',
    tipoVuelo: 'I',
    fecha: '2027-07-10T23:15:00',
    idAeropuertoOrigen: 1,
    idAeropuertoDestino: 8,
    aerolinea: 'Aerolíneas Argentinas',
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        VuelosService,
        {
          provide: getRepositoryToken(VuelosEntity),
          useValue: vuelosRepository,
        },
      ],
    }).compile();

    service = moduleRef.get(VuelosService);
  });

  describe('getAll', () => {
    it('filtra por aerolínea sin distinguir mayúsculas', async () => {
      vuelosRepository.findAndCount.mockResolvedValue([[], 0]);

      await service.getAll({ page: 1, limit: 20, aerolinea: 'british' });

      expect(vuelosRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ where: { aerolinea: ILike('%british%') } }),
      );
    });
  });

  describe('create', () => {
    it('guarda mismaReserva en false si no viene', async () => {
      const creado = await service.create(dto);

      expect(creado.aerolinea).toBe('Aerolíneas Argentinas');
      expect(creado.mismaReserva).toBe(false);
    });

    it('respeta mismaReserva cuando viene', async () => {
      const creado = await service.create({ ...dto, mismaReserva: true });

      expect(creado.mismaReserva).toBe(true);
    });

    it('rechaza origen y destino iguales', () => {
      expect(() => service.create({ ...dto, idAeropuertoDestino: 1 })).toThrow(
        BadRequestException,
      );
    });
  });

  describe('update', () => {
    it('cambia la aerolínea y mismaReserva', async () => {
      vuelosRepository.findOneBy.mockResolvedValue({
        idVuelo: 2,
        ...dto,
        fecha: new Date(dto.fecha),
        mismaReserva: false,
      });

      const actualizado = await service.update(2, {
        aerolinea: 'LATAM',
        mismaReserva: true,
      });

      expect(actualizado.aerolinea).toBe('LATAM');
      expect(actualizado.mismaReserva).toBe(true);
    });
  });
});
