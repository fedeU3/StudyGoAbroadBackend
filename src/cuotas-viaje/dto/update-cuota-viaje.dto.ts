import { PartialType } from '@nestjs/mapped-types';
import { IsIn, IsOptional } from 'class-validator';
import { CreateCuotaViajeDto } from './create-cuota-viaje.dto';
import { ESTADOS } from '../../common/validators/formats';

export class UpdateCuotaViajeDto extends PartialType(CreateCuotaViajeDto) {
  // A = Activa, B = Baja
  @IsOptional()
  @IsIn(ESTADOS)
  estado?: string;
}
