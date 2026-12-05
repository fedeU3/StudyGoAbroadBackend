import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdatePasajeroDto } from './update-pasajero.dto';
import { CreatePasajeroDto } from './create-pasajero.dto';

async function errores(
  clase: typeof CreatePasajeroDto | typeof UpdatePasajeroDto,
  body: Record<string, unknown>,
) {
  const dto = plainToInstance(clase, body);
  const resultado = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return resultado.map((error) => error.property);
}

describe('UpdatePasajeroDto', () => {
  it('acepta los campos nuevos', async () => {
    expect(
      await errores(UpdatePasajeroDto, {
        linkETA: 'https://example.com/eta.pdf',
        etaHecha: true,
        linkAutorizacion: 'https://example.com/autorizacion.pdf',
        tipoAutorizacion: 'ESCRIBANIA',
        autorizacionHecha: false,
        asistenciaViajero: 'Assist Card',
        asistenciaHecha: true,
      }),
    ).toEqual([]);
  });

  it('acepta null para borrar los opcionales', async () => {
    expect(
      await errores(UpdatePasajeroDto, {
        alergia: null,
        linkETA: null,
        tipoAutorizacion: null,
      }),
    ).toEqual([]);
  });

  it('rechaza null en los trámites y en los campos obligatorios', async () => {
    expect(
      await errores(UpdatePasajeroDto, { etaHecha: null, nombres: null }),
    ).toEqual(['nombres', 'etaHecha']);
  });

  it('rechaza un tipo de autorización desconocido y un link sin protocolo', async () => {
    expect(
      await errores(UpdatePasajeroDto, {
        tipoAutorizacion: 'NOTARIO',
        linkETA: 'example.com/eta.pdf',
      }),
    ).toEqual(['linkETA', 'tipoAutorizacion']);
  });
});

describe('CreatePasajeroDto', () => {
  it('rechaza null en los trámites', async () => {
    expect(
      await errores(CreatePasajeroDto, { asistenciaHecha: null }),
    ).toContain('asistenciaHecha');
  });
});
