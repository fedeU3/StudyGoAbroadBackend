import { IsCuit, normalizarCuit } from '../../common/validators/cuit';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { TELEFONO_REGEX } from '../../common/validators/formats';

// Los datos de contacto son opcionales: un texto vacío se guarda como NULL,
// así el formulario puede borrar un dato mandando ""
const vacioANull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim();
  return limpio === '' ? null : limpio;
};

export class CreateInstitucionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  institucion: string;

  @IsInt()
  idPais: number;

  @IsInt()
  idProvincia: number;

  @IsInt()
  idCiudad: number;

  @Transform(vacioANull)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  personaContacto?: string | null;

  @Transform(vacioANull)
  @IsOptional()
  @IsString()
  @MaxLength(150)
  direccion?: string | null;

  @Transform(vacioANull)
  @IsOptional()
  @IsEmail({}, { message: 'email debe ser un email válido' })
  @MaxLength(120)
  email?: string | null;

  @Transform(vacioANull)
  @IsOptional()
  @Matches(TELEFONO_REGEX, {
    message:
      'telefono debe tener al menos 6 dígitos y solo números, espacios, guiones, paréntesis y + al inicio',
  })
  @MaxLength(30)
  telefono?: string | null;

  // Opcional. Se guarda con guiones (XX-XXXXXXXX-X); también acepta los 11 dígitos sin guiones.
  // Un texto vacío se guarda como NULL.
  @Transform(normalizarCuit)
  @IsOptional()
  @IsCuit()
  cuit?: string | null;
}
