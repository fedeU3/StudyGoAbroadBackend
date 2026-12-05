import { PartialType } from '@nestjs/mapped-types';
import { IsIn, IsOptional } from 'class-validator';
import { CreatePasajeroDto } from './create-pasajero.dto';
import { ESTADOS } from '../../common/validators/formats';

// skipNullProperties: false → null solo se acepta en los campos opcionales del create
// (alergia, dieta, links, etc.), que son los que se pueden borrar
export class UpdatePasajeroDto extends PartialType(CreatePasajeroDto, {
  skipNullProperties: false,
}) {
  // A = Activo, B = Baja
  @IsOptional()
  @IsIn(ESTADOS)
  estado?: string;
}
