import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateInstitucionDto } from './create-institucion.dto';
import { UpdateInstitucionDto } from './update-institucion.dto';

const base = {
  institucion: 'Colegio Nacional',
  idPais: 9,
  idProvincia: 24,
  idCiudad: 1,
};

const completa = {
  ...base,
  personaContacto: 'María Pérez',
  direccion: 'Av. Sarmiento 450',
  email: 'secretaria@colegio.edu.ar',
  telefono: '0381 421-1234',
};

const validar = (datos: object) => {
  const dto = plainToInstance(CreateInstitucionDto, datos);
  return { dto, errores: validateSync(dto).map((e) => e.property) };
};

describe('CreateInstitucionDto', () => {
  it('acepta una institución con todos los datos de contacto', () => {
    expect(validar(completa).errores).toEqual([]);
  });

  it('los datos de contacto son opcionales', () => {
    expect(validar(base).errores).toEqual([]);
  });

  it('un texto vacío o con espacios se guarda como null', () => {
    const { dto, errores } = validar({
      ...base,
      personaContacto: '',
      direccion: '   ',
      email: '',
      telefono: '',
    });
    expect(errores).toEqual([]);
    expect(dto).toMatchObject({
      personaContacto: null,
      direccion: null,
      email: null,
      telefono: null,
    });
  });

  it('le saca los espacios de los extremos', () => {
    const { dto } = validar({ ...completa, personaContacto: '  María Pérez ' });
    expect(dto.personaContacto).toBe('María Pérez');
  });

  it('rechaza un email mal escrito', () => {
    expect(validar({ ...completa, email: 'secretaria@' }).errores).toEqual([
      'email',
    ]);
  });

  it.each(['+54 (381) 4211234', '3814211234', '0381-4211234'])(
    'acepta el teléfono %p',
    (telefono) => {
      expect(validar({ ...completa, telefono }).errores).toEqual([]);
    },
  );

  it.each(['12345', 'llamar al 4211234', '381+4211234', '1'.repeat(31)])(
    'rechaza el teléfono %p',
    (telefono) => {
      expect(validar({ ...completa, telefono }).errores).toEqual(['telefono']);
    },
  );

  it('respeta los largos de las columnas', () => {
    expect(
      validar({
        ...completa,
        personaContacto: 'a'.repeat(101),
        direccion: 'a'.repeat(151),
      }).errores,
    ).toEqual(['personaContacto', 'direccion']);
  });

  it('al editar se puede mandar solo un campo, o null para borrarlo', () => {
    for (const datos of [{ telefono: '4211234' }, { email: null }]) {
      const dto = plainToInstance(UpdateInstitucionDto, datos);
      expect(validateSync(dto)).toHaveLength(0);
    }
  });

  describe('cuit', () => {
    it('es opcional y acepta un CUIT válido', () => {
      const { dto, errores } = validar({ ...base, cuit: '30-71234567-1' });
      expect(errores).toEqual([]);
      expect(dto.cuit).toBe('30-71234567-1');
    });

    it('sin guiones se guarda con guiones', () => {
      const { dto, errores } = validar({ ...base, cuit: '30712345671' });
      expect(errores).toEqual([]);
      expect(dto.cuit).toBe('30-71234567-1');
    });

    it('vacío se guarda como null', () => {
      const dto = plainToInstance(UpdateInstitucionDto, { cuit: '' });
      expect(validateSync(dto)).toHaveLength(0);
      expect(dto.cuit).toBeNull();
    });

    it.each(['30-71234567-2', '30-7123-1', 'no tiene'])(
      'rechaza %p',
      (cuit) => {
        expect(validar({ ...base, cuit }).errores).toEqual(['cuit']);
      },
    );
  });
});
