import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { FECHA_REGEX } from '../../common/validators/formats';

export const TIPOS_AUTORIZACION = ['MIGRACIONES', 'ESCRIBANIA'];

export class CreatePasajeroDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  idFactura: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  nombres: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  apellido: string;

  @Matches(/^\d{8}$/, { message: 'dni debe tener 8 dígitos' })
  dni: string;

  // YYYY-MM-DD, no futura (se valida en el service)
  @Matches(FECHA_REGEX, {
    message: 'fechaNacimiento debe tener formato YYYY-MM-DD',
  })
  fechaNacimiento: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  nacionalidad: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  domicilio: string;

  @IsEmail()
  @MaxLength(120)
  email: string;

  @IsInt()
  idProvincia: number;

  @IsInt()
  idCiudad: number;

  @IsInt()
  idInstitucion: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  alergia?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  dieta?: string;

  // Los links y textos aceptan null para borrarlos. Los "hecha" no: la columna es NOT NULL.
  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: 'linkETA debe ser una URL con http:// o https://' },
  )
  @MaxLength(500)
  linkETA?: string | null;

  @ValidateIf((_, valor) => valor !== undefined)
  @IsBoolean()
  etaHecha?: boolean;

  @IsOptional()
  @IsUrl(
    { require_protocol: true },
    { message: 'linkAutorizacion debe ser una URL con http:// o https://' },
  )
  @MaxLength(500)
  linkAutorizacion?: string | null;

  @IsOptional()
  @IsIn(TIPOS_AUTORIZACION, {
    message: `tipoAutorizacion acepta: ${TIPOS_AUTORIZACION.join(', ')}`,
  })
  tipoAutorizacion?: string | null;

  @ValidateIf((_, valor) => valor !== undefined)
  @IsBoolean()
  autorizacionHecha?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  asistenciaViajero?: string | null;

  @ValidateIf((_, valor) => valor !== undefined)
  @IsBoolean()
  asistenciaHecha?: boolean;
}
