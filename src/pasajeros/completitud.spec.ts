import {
  ContactoCompletitud,
  PasajeroCompletitud,
  completitud,
} from './completitud';

// Reproduce los pasajeros de prueba 144 a 151 del seed poblacional
const contacto = (
  idContacto: number,
  datos: Partial<ContactoCompletitud> = {},
): ContactoCompletitud => ({
  idContacto,
  estado: 'A',
  nombres: 'Madre',
  apellido: 'Prueba',
  celular: '+5493815550144',
  email: 'madre@example.com',
  domicilio: 'Calle Falsa 123',
  ocupacionLaboral: 'Docente',
  ...datos,
});

const pasajero = (
  datos: Partial<PasajeroCompletitud> = {},
): PasajeroCompletitud => ({
  idFactura: 'TEST-0144',
  idPasaporte: 56,
  nombres: 'Prueba Completa',
  apellido: 'Migraciones',
  dni: 'PR000144',
  fechaNacimiento: '2010-03-15',
  nacionalidad: 'Argentina',
  domicilio: 'Av. Siempre Viva 144',
  email: 'prueba.completa144@example.com',
  alergia: 'Penicilina',
  dieta: 'Vegetariana',
  linkETA: 'https://example.com/eta/144.pdf',
  etaHecha: true,
  linkAutorizacion: 'https://example.com/autorizacion/144.pdf',
  tipoAutorizacion: 'MIGRACIONES',
  autorizacionHecha: true,
  asistenciaViajero: 'Assist Card',
  asistenciaHecha: true,
  contactos: [contacto(1), contacto(2, { nombres: 'Padre' })],
  ...datos,
});

describe('completitud', () => {
  it('144: con todos los datos es COMPLETA y no le falta nada', () => {
    expect(completitud(pasajero())).toEqual({
      estadoInfo: 'COMPLETA',
      camposFaltantes: [],
    });
  });

  it('146: con lo básico pero sin alergia, dieta ni datos de un contacto es BASICA', () => {
    const resultado = completitud(
      pasajero({
        alergia: null,
        dieta: null,
        contactos: [
          contacto(5),
          contacto(6, { email: null, domicilio: null, ocupacionLaboral: null }),
        ],
      }),
    );

    expect(resultado).toEqual({
      estadoInfo: 'BASICA',
      camposFaltantes: [
        'alergia',
        'dieta',
        'contactos.6.email',
        'contactos.6.domicilio',
        'contactos.6.ocupacionLaboral',
      ],
    });
  });

  it('147: sin pasaporte es INCOMPLETA', () => {
    const resultado = completitud(pasajero({ idPasaporte: null }));
    expect(resultado).toEqual({
      estadoInfo: 'INCOMPLETA',
      camposFaltantes: ['idPasaporte'],
    });
  });

  it('148: con un solo contacto es INCOMPLETA', () => {
    const resultado = completitud(pasajero({ contactos: [contacto(7)] }));
    expect(resultado).toEqual({
      estadoInfo: 'INCOMPLETA',
      camposFaltantes: ['contactos'],
    });
  });

  it('149: sin contactos es INCOMPLETA', () => {
    expect(completitud(pasajero({ contactos: [] })).estadoInfo).toBe(
      'INCOMPLETA',
    );
  });

  it('150: con los trámites sin hacer es INCOMPLETA y los informa', () => {
    const resultado = completitud(
      pasajero({
        etaHecha: false,
        linkAutorizacion: null,
        tipoAutorizacion: null,
        autorizacionHecha: false,
        asistenciaViajero: null,
        asistenciaHecha: false,
      }),
    );

    expect(resultado).toEqual({
      estadoInfo: 'INCOMPLETA',
      camposFaltantes: [
        'etaHecha',
        'linkAutorizacion',
        'tipoAutorizacion',
        'autorizacionHecha',
        'asistenciaViajero',
        'asistenciaHecha',
      ],
    });
  });

  it('151: un contacto dado de baja no cuenta', () => {
    const resultado = completitud(
      pasajero({
        contactos: [contacto(8), contacto(9, { estado: 'B', email: null })],
      }),
    );
    expect(resultado).toEqual({
      estadoInfo: 'INCOMPLETA',
      camposFaltantes: ['contactos'],
    });
  });

  it('un texto en blanco cuenta como faltante', () => {
    expect(completitud(pasajero({ dieta: '   ' }))).toEqual({
      estadoInfo: 'BASICA',
      camposFaltantes: ['dieta'],
    });
  });

  it('con lo básico completo, a un link faltante le corresponde BASICA', () => {
    expect(completitud(pasajero({ linkETA: null })).estadoInfo).toBe('BASICA');
  });
});
