import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PasajerosQueryDto } from './pasajeros-query.dto';

// Igual que el ValidationPipe global: conversión implícita de la query string
async function convertir(query: Record<string, unknown>) {
  const dto = plainToInstance(PasajerosQueryDto, query, {
    enableImplicitConversion: true,
  });
  return {
    dto,
    errores: await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  };
}

describe('PasajerosQueryDto', () => {
  it('separa alertaMorosidad por comas', async () => {
    const { dto, errores } = await convertir({
      alertaMorosidad: 'AMARILLO, ROJO',
    });
    expect(errores).toHaveLength(0);
    expect(dto.alertaMorosidad).toEqual(['AMARILLO', 'ROJO']);
  });

  it('acepta el parámetro repetido', async () => {
    const { dto } = await convertir({ alertaMorosidad: ['AL_DIA', 'ROJO'] });
    expect(dto.alertaMorosidad).toEqual(['AL_DIA', 'ROJO']);
  });

  it('rechaza una alerta desconocida', async () => {
    const { errores } = await convertir({ alertaMorosidad: 'VERDE' });
    expect(errores).toHaveLength(1);
  });

  it('separa estadoInfo por comas y rechaza valores desconocidos', async () => {
    const ok = await convertir({ estadoInfo: 'BASICA,INCOMPLETA' });
    expect(ok.errores).toHaveLength(0);
    expect(ok.dto.estadoInfo).toEqual(['BASICA', 'INCOMPLETA']);

    const mal = await convertir({ estadoInfo: 'VERDE' });
    expect(mal.errores).toHaveLength(1);
  });

  it('convierte soloIncompletos a booleano', async () => {
    const { dto, errores } = await convertir({ soloIncompletos: 'true' });
    expect(errores).toHaveLength(0);
    expect(dto.soloIncompletos).toBe(true);
  });

  it('valida mesVencimiento y soloPendientes', async () => {
    const ok = await convertir({
      mesVencimiento: '2026-12',
      soloPendientes: 'true',
    });
    expect(ok.errores).toHaveLength(0);
    expect(ok.dto.soloPendientes).toBe(true);

    const mal = await convertir({ mesVencimiento: '2026-13' });
    expect(mal.errores).toHaveLength(1);
  });
});
