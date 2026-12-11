import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateViajeDto } from './create-viaje.dto';
import { UpdateViajeDto } from './update-viaje.dto';

const validar = <T extends object>(clase: new () => T, datos: object) => {
  const dto = plainToInstance(clase, datos);
  return { dto, errores: validateSync(dto).map((e) => e.property) };
};

describe('alojamientoEntreVuelos en los DTOs de viaje', () => {
  const base = { idPrograma: 1, fechaSalida: '2027-07-10' };

  it('es opcional', () => {
    expect(validar(CreateViajeDto, base).errores).toEqual([]);
  });

  it('guarda el nombre sin espacios de más', () => {
    const { dto, errores } = validar(CreateViajeDto, {
      ...base,
      alojamientoEntreVuelos: '  Hotel Ezeiza  ',
    });
    expect(errores).toEqual([]);
    expect(dto.alojamientoEntreVuelos).toBe('Hotel Ezeiza');
  });

  it('un texto vacío o con espacios se guarda como null', () => {
    const { dto, errores } = validar(UpdateViajeDto, {
      alojamientoEntreVuelos: '   ',
    });
    expect(errores).toEqual([]);
    expect(dto.alojamientoEntreVuelos).toBeNull();
  });

  it('no acepta más de 150 caracteres', () => {
    const { errores } = validar(CreateViajeDto, {
      ...base,
      alojamientoEntreVuelos: 'a'.repeat(151),
    });
    expect(errores).toEqual(['alojamientoEntreVuelos']);
  });
});
