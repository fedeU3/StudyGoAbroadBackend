import { PartialType } from '@nestjs/mapped-types';
import { IsIn, IsOptional } from 'class-validator';
import { CreateContactoPasajeroDto } from './create-contacto-pasajero.dto';
import { ESTADOS } from '../../common/validators/formats';

export class UpdateContactoPasajeroDto extends PartialType(
  CreateContactoPasajeroDto,
) {
  // A = Activo, B = Baja
  @IsOptional()
  @IsIn(ESTADOS)
  estado?: string;
}
