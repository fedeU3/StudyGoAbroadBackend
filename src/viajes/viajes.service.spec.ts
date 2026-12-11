import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ViajesService } from './viajes.service';
import { ViajesEntity } from './viajes.entity';
import { ViajesPasajerosService } from '../viajes-pasajeros/viajes-pasajeros.service';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';
import { ProgramasEntity } from '../programas/programas.entity';
import { VuelosEntity } from '../vuelos/vuelos.entity';
import { MorosidadService } from '../cuotas-viaje/morosidad.service';

describe('ViajesService', () => {
  let service: ViajesService;

  // Vuelos de prueba. Las fechas son TIMESTAMP: pg las devuelve como Date en hora local.
  const VUELOS: Record<
    number,
    { idVuelo: number; numeroVuelo: string; tipoVuelo: string; fecha: Date }
  > = {
    1: {
      idVuelo: 1,
      numeroVuelo: 'AA900',
      tipoVuelo: 'I',
      fecha: new Date(2027, 6, 10, 22, 30),
    },
    2: {
      idVuelo: 2,
      numeroVuelo: 'AA901',
      tipoVuelo: 'I',
      fecha: new Date(2027, 6, 31, 9, 0),
    },
    3: {
      idVuelo: 3,
      numeroVuelo: 'AR1450',
      tipoVuelo: 'N',
      fecha: new Date(2027, 6, 10, 8, 0),
    },
    4: {
      idVuelo: 4,
      numeroVuelo: 'AR1451',
      tipoVuelo: 'N',
      fecha: new Date(2027, 7, 1, 15, 0),
    },
    5: {
      idVuelo: 5,
      numeroVuelo: 'AA899',
      tipoVuelo: 'I',
      fecha: new Date(2027, 6, 1, 10, 0),
    },
  };

  const pasajero = (
    idPasajero: number,
    datos: Record<string, unknown> = {},
  ) => ({
    idPasajero,
    nombres: 'Nombre',
    apellido: `Apellido ${idPasajero}`,
    dni: '40123456',
    email: `p${idPasajero}@example.com`,
    estado: 'A',
    institucion: { idInstitucion: 1, institucion: 'Colegio' },
    pasaporte: { idPasaporte: idPasajero, fechaVencimiento: '2035-01-01' },
    ...datos,
  });

  const manager = {
    create: jest.fn((_: unknown, datos: object) => datos),
    save: jest.fn((datos: object) =>
      Promise.resolve({ ...datos, idViaje: 10 }),
    ),
  };
  const dataSource = {
    transaction: jest.fn((trabajo: (m: typeof manager) => Promise<unknown>) =>
      trabajo(manager),
    ),
    query: jest.fn(),
  };
  const viajesRepository = {
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    findAndCount: jest.fn(),
    find: jest.fn(),
    save: jest.fn((viaje: object) => Promise.resolve(viaje)),
  };
  const viajesPasajerosService = {
    agregar: jest.fn(),
    quitar: jest.fn(),
    contarPorViaje: jest.fn(),
    getViajesDePasajero: jest.fn(),
  };
  const pasajerosRepository = { findBy: jest.fn() };
  const programasRepository = { findOneBy: jest.fn() };
  const vuelosRepository = {
    findOneBy: jest.fn(({ idVuelo }: { idVuelo: number }) =>
      Promise.resolve(VUELOS[idVuelo] ?? null),
    ),
  };
  const morosidadService = { cuotasAplicadas: jest.fn() };

  // Lo que devuelve getById: el viaje guardado con sus vuelos y pasajeros
  function mockDetalle(
    viaje: Record<string, unknown>,
    pasajeros: ReturnType<typeof pasajero>[] = [],
  ) {
    const vuelo = (id: unknown) => (typeof id === 'number' ? VUELOS[id] : null);
    viajesRepository.findOne.mockResolvedValue({
      idViaje: 10,
      idPrograma: 1,
      idVueloInternacionalIda: null,
      idVueloInternacionalVuelta: null,
      idVueloNacionalIda: null,
      idVueloNacionalVuelta: null,
      ...viaje,
      vueloInternacionalIda: vuelo(viaje.idVueloInternacionalIda),
      vueloInternacionalVuelta: vuelo(viaje.idVueloInternacionalVuelta),
      vueloNacionalIda: vuelo(viaje.idVueloNacionalIda),
      vueloNacionalVuelta: vuelo(viaje.idVueloNacionalVuelta),
      programa: { idPrograma: 1, nombrePrograma: 'Study and Travel' },
      inscripciones: pasajeros.map((p) => ({ pasajero: p })),
    });
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    programasRepository.findOneBy.mockResolvedValue({ idPrograma: 1 });
    pasajerosRepository.findBy.mockResolvedValue([]);
    morosidadService.cuotasAplicadas.mockResolvedValue([]);
    viajesPasajerosService.contarPorViaje.mockResolvedValue(new Map());

    const moduleRef = await Test.createTestingModule({
      providers: [
        ViajesService,
        { provide: DataSource, useValue: dataSource },
        {
          provide: getRepositoryToken(ViajesEntity),
          useValue: viajesRepository,
        },
        { provide: ViajesPasajerosService, useValue: viajesPasajerosService },
        {
          provide: getRepositoryToken(PasajerosEntity),
          useValue: pasajerosRepository,
        },
        {
          provide: getRepositoryToken(ProgramasEntity),
          useValue: programasRepository,
        },
        {
          provide: getRepositoryToken(VuelosEntity),
          useValue: vuelosRepository,
        },
        { provide: MorosidadService, useValue: morosidadService },
      ],
    }).compile();

    service = moduleRef.get(ViajesService);
  });

  describe('create: vuelos', () => {
    it('cada tramo acepta solo vuelos de su tipo', async () => {
      await expect(
        service.create({ idPrograma: 1, idVueloInternacionalIda: 3 }),
      ).rejects.toThrow(
        new BadRequestException(
          'El vuelo AR1450 no se puede asignar como internacional de ida: es nacional',
        ),
      );
      await expect(
        service.create({
          idPrograma: 1,
          fechaSalida: '2027-07-10',
          idVueloNacionalIda: 1,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'El vuelo AA900 no se puede asignar como nacional de ida: es internacional',
        ),
      );
    });

    it('no acepta una vuelta sin su ida', async () => {
      await expect(
        service.create({
          idPrograma: 1,
          fechaSalida: '2027-07-10',
          idVueloInternacionalVuelta: 2,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'No se puede cargar el vuelo internacional de vuelta sin el de ida',
        ),
      );
    });

    it('la vuelta tiene que ser posterior a la ida', async () => {
      await expect(
        service.create({
          idPrograma: 1,
          idVueloInternacionalIda: 1,
          idVueloInternacionalVuelta: 5,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'El vuelo internacional de vuelta tiene que ser posterior al de ida',
        ),
      );
      await expect(
        service.create({
          idPrograma: 1,
          fechaSalida: '2027-07-10',
          idVueloNacionalIda: 4,
          idVueloNacionalVuelta: 3,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'El vuelo nacional de vuelta tiene que ser posterior al de ida',
        ),
      );
    });

    it('devuelve 404 si un vuelo no existe', async () => {
      await expect(
        service.create({ idPrograma: 1, idVueloInternacionalIda: 99 }),
      ).rejects.toThrow(new NotFoundException('Vuelo con id 99 no encontrado'));
    });

    it('devuelve 404 si el programa no existe', async () => {
      programasRepository.findOneBy.mockResolvedValue(null);
      await expect(
        service.create({ idPrograma: 9, fechaSalida: '2027-07-10' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('create: fecha de salida', () => {
    it('con vuelo internacional de ida, la fecha es la del vuelo', async () => {
      mockDetalle({ idVueloInternacionalIda: 1, fechaSalida: '2027-07-10' });

      await service.create({ idPrograma: 1, idVueloInternacionalIda: 1 });

      expect(manager.create).toHaveBeenCalledWith(
        ViajesEntity,
        expect.objectContaining({ fechaSalida: '2027-07-10' }),
      );
    });

    // En el alta la fecha enviada se ignora; en el update, en cambio, devuelve 400
    it('en el alta, la fecha del vuelo de ida prevalece sobre la enviada', async () => {
      mockDetalle({ idVueloInternacionalIda: 1, fechaSalida: '2027-07-10' });

      await service.create({
        idPrograma: 1,
        fechaSalida: '2027-07-01',
        idVueloInternacionalIda: 1,
      });

      expect(manager.create).toHaveBeenCalledWith(
        ViajesEntity,
        expect.objectContaining({ fechaSalida: '2027-07-10' }),
      );
    });

    it('en el update, no acepta fechaSalida si el viaje tiene vuelo internacional de ida', async () => {
      viajesRepository.findOneBy.mockResolvedValue({
        idViaje: 10,
        fechaSalida: '2027-07-10',
        idVueloInternacionalIda: 1,
      });

      await expect(
        service.update(10, { fechaSalida: '2027-07-01' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('sin vuelo de ida, la fecha tentativa es obligatoria', async () => {
      await expect(service.create({ idPrograma: 1 })).rejects.toThrow(
        new BadRequestException(
          'fechaSalida es obligatoria si no hay vuelo internacional de ida',
        ),
      );
    });
  });

  describe('create: pasajeros', () => {
    it('crea el viaje y suma los pasajeros en la misma transacción', async () => {
      pasajerosRepository.findBy.mockResolvedValue([pasajero(1), pasajero(2)]);
      mockDetalle({ fechaSalida: '2027-07-10' }, [pasajero(1), pasajero(2)]);

      const viaje = await service.create({
        idPrograma: 1,
        fechaSalida: '2027-07-10',
        idsPasajeros: [1, 2],
      });

      expect(viajesPasajerosService.agregar).toHaveBeenCalledWith(
        10,
        [1, 2],
        manager,
      );
      expect(viaje.cantidadPasajeros).toBe(2);
      expect(viaje.fechaSalidaTentativa).toBe(true);
    });

    it('devuelve 404 si un pasajero no existe', async () => {
      pasajerosRepository.findBy.mockResolvedValue([pasajero(1)]);

      await expect(
        service.create({
          idPrograma: 1,
          fechaSalida: '2027-07-10',
          idsPasajeros: [1, 2],
        }),
      ).rejects.toThrow(
        new NotFoundException('Pasajero con id 2 no encontrado'),
      );
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('no suma pasajeros dados de baja', async () => {
      pasajerosRepository.findBy.mockResolvedValue([
        pasajero(1),
        pasajero(2, { estado: 'B' }),
      ]);

      await expect(
        service.create({
          idPrograma: 1,
          fechaSalida: '2027-07-10',
          idsPasajeros: [1, 2],
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'No se pueden sumar al viaje pasajeros dados de baja: Nombre Apellido 2',
        ),
      );
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });
  });

  describe('advertencias de pasaporte', () => {
    it('avisa sin bloquear si el pasaporte vence antes de la vuelta o no está cargado', async () => {
      const pasajeros = [
        pasajero(1),
        pasajero(2, {
          pasaporte: { idPasaporte: 2, fechaVencimiento: '2027-07-20' },
        }),
        pasajero(3, { pasaporte: null }),
      ];
      pasajerosRepository.findBy.mockResolvedValue(pasajeros);
      mockDetalle(
        {
          idVueloInternacionalIda: 1,
          idVueloInternacionalVuelta: 2,
          fechaSalida: '2027-07-10',
        },
        pasajeros,
      );

      const viaje = await service.create({
        idPrograma: 1,
        idVueloInternacionalIda: 1,
        idVueloInternacionalVuelta: 2,
        idsPasajeros: [1, 2, 3],
      });

      expect(viaje.advertencias).toEqual([
        'El pasaporte de Nombre Apellido 2 vence el 2027-07-20, antes de la vuelta (2027-07-31)',
        'Nombre Apellido 3 no tiene pasaporte cargado',
      ]);
    });

    it('sin vuelta, compara contra la salida', async () => {
      const pasajeros = [
        pasajero(1, {
          pasaporte: { idPasaporte: 1, fechaVencimiento: '2027-07-01' },
        }),
      ];
      pasajerosRepository.findBy.mockResolvedValue(pasajeros);
      mockDetalle({ fechaSalida: '2027-07-10' }, pasajeros);

      const viaje = await service.create({
        idPrograma: 1,
        fechaSalida: '2027-07-10',
        idsPasajeros: [1],
      });

      expect(viaje.advertencias).toEqual([
        'El pasaporte de Nombre Apellido 1 vence el 2027-07-01, antes de la salida (2027-07-10)',
      ]);
    });

    it('al agregar pasajeros, avisa solo por los nuevos', async () => {
      const vencido = { idPasaporte: 9, fechaVencimiento: '2020-01-01' };
      const pasajeros = [
        pasajero(1, { pasaporte: vencido }),
        pasajero(2, { pasaporte: vencido }),
      ];
      viajesRepository.findOneBy.mockResolvedValue({ idViaje: 10 });
      pasajerosRepository.findBy.mockResolvedValue([pasajeros[1]]);
      mockDetalle({ fechaSalida: '2027-07-10' }, pasajeros);

      const viaje = await service.agregarPasajeros(10, { idsPasajeros: [2] });

      expect(viaje.advertencias).toHaveLength(1);
      expect(viaje.advertencias[0]).toContain('Apellido 2');
    });
  });

  describe('update', () => {
    it('null quita un vuelo y undefined lo deja como estaba', async () => {
      const viaje = {
        idViaje: 10,
        fechaSalida: '2027-07-10',
        idVueloInternacionalIda: 1,
        idVueloInternacionalVuelta: 2,
        idVueloNacionalIda: 3,
        idVueloNacionalVuelta: null,
      };
      viajesRepository.findOneBy.mockResolvedValue(viaje);
      mockDetalle({ ...viaje, idVueloInternacionalVuelta: null });

      await service.update(10, { idVueloInternacionalVuelta: null });

      expect(viajesRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          idVueloInternacionalIda: 1,
          idVueloInternacionalVuelta: null,
          idVueloNacionalIda: 3,
        }),
      );
    });

    it('al quitar el vuelo de ida, conserva la fecha como tentativa', async () => {
      const viaje = {
        idViaje: 10,
        fechaSalida: '2027-07-10',
        idVueloInternacionalIda: 1,
        idVueloInternacionalVuelta: null,
      };
      viajesRepository.findOneBy.mockResolvedValue(viaje);
      mockDetalle({ fechaSalida: '2027-07-10' });

      await service.update(10, { idVueloInternacionalIda: null });

      expect(viajesRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          idVueloInternacionalIda: null,
          fechaSalida: '2027-07-10',
        }),
      );
    });

    it('devuelve 404 si el viaje no existe', async () => {
      viajesRepository.findOneBy.mockResolvedValue(null);
      await expect(service.update(99, {})).rejects.toThrow(
        new NotFoundException('Viaje con id 99 no encontrado'),
      );
    });
  });

  describe('alojamiento entre vuelos', () => {
    const viaje = () => ({
      idViaje: 10,
      fechaSalida: '2027-07-10',
      idVueloInternacionalIda: null,
      idVueloInternacionalVuelta: null,
      idVueloNacionalIda: null,
      idVueloNacionalVuelta: null,
      alojamientoEntreVuelos: 'Hotel Ezeiza',
    });

    it('se guarda en el alta, y sin enviarlo queda en null', async () => {
      mockDetalle({ fechaSalida: '2027-07-10' });

      await service.create({
        idPrograma: 1,
        fechaSalida: '2027-07-10',
        alojamientoEntreVuelos: 'Hotel Ezeiza',
      });
      expect(manager.create).toHaveBeenLastCalledWith(
        ViajesEntity,
        expect.objectContaining({ alojamientoEntreVuelos: 'Hotel Ezeiza' }),
      );

      await service.create({ idPrograma: 1, fechaSalida: '2027-07-10' });
      expect(manager.create).toHaveBeenLastCalledWith(
        ViajesEntity,
        expect.objectContaining({ alojamientoEntreVuelos: null }),
      );
    });

    it('en el update, sin enviarlo no cambia y null lo borra', async () => {
      viajesRepository.findOneBy.mockResolvedValue(viaje());
      mockDetalle({ fechaSalida: '2027-07-10' });

      await service.update(10, { fechaSalida: '2027-07-11' });
      expect(viajesRepository.save).toHaveBeenLastCalledWith(
        expect.objectContaining({ alojamientoEntreVuelos: 'Hotel Ezeiza' }),
      );

      viajesRepository.findOneBy.mockResolvedValue(viaje());
      await service.update(10, { alojamientoEntreVuelos: null });
      expect(viajesRepository.save).toHaveBeenLastCalledWith(
        expect.objectContaining({ alojamientoEntreVuelos: null }),
      );
    });
  });

  describe('quitarPasajero', () => {
    beforeEach(() =>
      viajesRepository.findOneBy.mockResolvedValue({ idViaje: 10 }),
    );

    it('no quita a un pasajero con pagos en el viaje', async () => {
      dataSource.query.mockResolvedValue([{ tienePagos: true }]);

      await expect(service.quitarPasajero(10, 1)).rejects.toThrow(
        ConflictException,
      );
      expect(viajesPasajerosService.quitar).not.toHaveBeenCalled();
    });

    it('sin pagos, borra la inscripción', async () => {
      dataSource.query.mockResolvedValue([{ tienePagos: false }]);
      mockDetalle({ fechaSalida: '2027-07-10' });

      await service.quitarPasajero(10, 1);

      expect(viajesPasajerosService.quitar).toHaveBeenCalledWith(10, 1);
    });
  });

  describe('getByPasajero', () => {
    it('muestra los viajes de un pasajero dado de baja', async () => {
      pasajerosRepository.findBy.mockResolvedValue([
        pasajero(1, { estado: 'B' }),
      ]);
      viajesPasajerosService.getViajesDePasajero.mockResolvedValue([
        {
          idViaje: 1,
          fechaSalida: '2026-01-10',
          idVueloInternacionalIda: null,
        },
        { idViaje: 2, fechaSalida: '2027-07-10', idVueloInternacionalIda: 1 },
      ]);

      const viajes = await service.getByPasajero(1);

      expect(viajes.map((viaje) => viaje.idViaje)).toEqual([2, 1]);
    });
  });
});
