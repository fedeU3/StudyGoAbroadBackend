import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateAeropuertoDto } from './create-aeropuerto.dto';
import { UpdateAeropuertoDto } from './update-aeropuerto.dto';

const validar = (datos: object) => {
  const dto = plainToInstance(CreateAeropuertoDto, datos);
  return { dto, errores: validateSync(dto) };
};

describe('CreateAeropuertoDto', () => {
  const nombre =
    'Aeropuerto Internacional Ministro Pistarini - Ezeiza Argentina';

  it('acepta un código de 3 letras mayúsculas', () => {
    const { errores } = validar({ aeropuerto: nombre, codigoIATA: 'EZE' });
    expect(errores).toHaveLength(0);
  });

  it('pasa el código a mayúsculas y le saca los espacios', () => {
    const { dto, errores } = validar({
      aeropuerto: nombre,
      codigoIATA: ' eze ',
    });
    expect(errores).toHaveLength(0);
    expect(dto.codigoIATA).toBe('EZE');
  });

  it.each(['EZ', 'EZEI', 'E1E', '', 123])(
    'rechaza el código %p',
    (codigoIATA) => {
      const { errores } = validar({ aeropuerto: nombre, codigoIATA });
      expect(errores.map((e) => e.property)).toEqual(['codigoIATA']);
    },
  );

  it('el código es obligatorio al crear', () => {
    const { errores } = validar({ aeropuerto: nombre });
    expect(errores.map((e) => e.property)).toEqual(['codigoIATA']);
  });

  it('al editar se puede mandar solo el código', () => {
    const dto = plainToInstance(UpdateAeropuertoDto, { codigoIATA: 'aep' });
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.codigoIATA).toBe('AEP');
  });
});
