import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PasajerosService } from './pasajeros.service';
import { PasajerosEntity } from './pasajeros.entity';
import { PasajerosQueryDto } from './dto/pasajeros-query.dto';
import { MorosidadService } from '../cuotas-viaje/morosidad.service';

describe('PasajerosService', () => {
  let service: PasajerosService;
  const pasajerosRepository = { find: jest.fn(), findAndCount: jest.fn(), findOne: jest.fn() };
  const morosidadService = { cuotasAplicadas: jest.fn(), porPasajero: jest.fn() };

  const contacto = (idContacto: number) => ({
    idContacto,
    estado: 'A',
    nombres: 'Madre',
    apellido: 'Prueba',
    celular: '+5493815550144',
    email: 'madre@example.com',
    domicilio: 'Calle Falsa 123',
    ocupacionLaboral: 'Docente',
  });

  // Pasajero con todos los datos; cada caso pisa lo que necesita
  const pasajero = (idPasajero: number, datos: Record<string, unknown> = {}) => ({
    idPasajero,
    idFactura: `TEST-${idPasajero}`,
    idPasaporte: idPasajero,
    nombres: 'Nombre',
    apellido: `Apellido ${idPasajero}`,
    dni: '40123456',
    fechaNacimiento: '2010-01-01',
    nacionalidad: 'Argentina',
    domicilio: 'Calle Falsa 123',
    email: `p${idPasajero}@example.com`,
    alergia: 'Ninguna',
    dieta: 'Ninguna',
    linkETA: 'https://example.com/eta.pdf',
    etaHecha: true,
    linkAutorizacion: 'https://example.com/autorizacion.pdf',
    tipoAutorizacion: 'MIGRACIONES',
    autorizacionHecha: true,
    asistenciaViajero: 'Assist Card',
    asistenciaHecha: true,
    estado: 'A',
    contactos: [contacto(idPasajero * 10), contacto(idPasajero * 10 + 1)],
    ...datos,
  });

  // 1 COMPLETA, 2 BASICA (sin dieta), 3 INCOMPLETA (sin pasaporte), 4 INCOMPLETA (sin contactos)
  const pasajeros = [
    pasajero(1),
    pasajero(2, { dieta: null }),
    pasajero(3, { idPasaporte: null }),
    pasajero(4, { contactos: [] }),
  ];

  const query = (datos: Partial<PasajerosQueryDto> = {}) => ({ page: 1, limit: 20, ...datos }) as PasajerosQueryDto;

  beforeEach(async () => {
    jest.clearAllMocks();
    morosidadService.cuotasAplicadas.mockResolvedValue([]);

    // Responde según lo que pide cada consulta: candidatos, completitud o página
    pasajerosRepository.find.mockImplementation(({ where }: { where: { idPasajero?: { value: number[] } } }) => {
      const ids = where.idPasajero?.value;
      return Promise.resolve(ids ? pasajeros.filter((p) => ids.includes(p.idPasajero)) : pasajeros);
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        PasajerosService,
        { provide: getRepositoryToken(PasajerosEntity), useValue: pasajerosRepository },
        { provide: MorosidadService, useValue: morosidadService },
      ],
    }).compile();

    service = moduleRef.get(PasajerosService);
  });

  describe('getAll', () => {
    it('agrega estadoInfo y camposFaltantes a cada pasajero', async () => {
      pasajerosRepository.findAndCount.mockResolvedValue([pasajeros.slice(0, 2), 2]);

      const resultado = await service.getAll(query());

      expect(resultado.items.map((p) => [p.idPasajero, p.estadoInfo, p.camposFaltantes])).toEqual([
        [1, 'COMPLETA', []],
        [2, 'BASICA', ['dieta']],
      ]);
    });

    it('filtra por estadoInfo antes de paginar', async () => {
      const resultado = await service.getAll(query({ estadoInfo: ['INCOMPLETA'], limit: 1 }));

      expect(resultado.total).toBe(2);
      expect(resultado.items.map((p) => p.idPasajero)).toEqual([3]);
    });

    it('soloIncompletos deja afuera a los COMPLETA', async () => {
      const resultado = await service.getAll(query({ soloIncompletos: true }));

      expect(resultado.items.map((p) => p.estadoInfo)).toEqual(['BASICA', 'INCOMPLETA', 'INCOMPLETA']);
      expect(resultado.total).toBe(3);
    });

    it('soloIncompletos junto con estadoInfo se combinan', async () => {
      const resultado = await service.getAll(query({ estadoInfo: ['COMPLETA', 'BASICA'], soloIncompletos: true }));

      expect(resultado.items.map((p) => p.idPasajero)).toEqual([2]);
    });
  });

  describe('getById', () => {
    it('calcula la completitud solo con los contactos activos', async () => {
      pasajerosRepository.findOne.mockResolvedValue({
        ...pasajero(5),
        contactos: [contacto(50), { ...contacto(51), estado: 'B' }],
        inscripciones: [],
      });
      morosidadService.porPasajero.mockResolvedValue(new Map());

      const detalle = await service.getById(5);

      expect(detalle.estadoInfo).toBe('INCOMPLETA');
      expect(detalle.camposFaltantes).toEqual(['contactos']);
      expect(detalle.contactos).toHaveLength(1);
    });
  });
});
