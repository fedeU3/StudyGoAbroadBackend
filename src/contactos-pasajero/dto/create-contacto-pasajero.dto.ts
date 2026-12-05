import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { CELULAR_REGEX } from '../../common/validators/formats';
import { TIPOS_CONTACTO } from '../contactos-pasajero.entity';

export class CreateContactoPasajeroDto {
  @IsIn(TIPOS_CONTACTO, {
    message: `tipo debe ser uno de: ${TIPOS_CONTACTO.join(', ')}`,
  })
  tipo: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  nombres: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  apellido: string;

  @Matches(CELULAR_REGEX, {
    message:
      'celular debe tener entre 7 y 15 dígitos, sin espacios ni guiones, con + opcional al inicio',
  })
  celular: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(120)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  domicilio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  ocupacionLaboral?: string;
}
