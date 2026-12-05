import { IsInt, Matches, Min } from 'class-validator';
import { FECHA_REGEX, MONTO_REGEX } from '../../common/validators/formats';

export class CreateCuotaViajeDto {
  // Único por viaje, también entre las cuotas dadas de baja
  @IsInt()
  @Min(1)
  numeroCuota: number;

  // String decimal positivo, por ejemplo "500.00"
  @Matches(MONTO_REGEX, {
    message: 'monto debe ser un decimal positivo, por ejemplo "500.00"',
  })
  monto: string;

  @Matches(FECHA_REGEX, {
    message: 'fechaVencimiento debe tener formato YYYY-MM-DD',
  })
  fechaVencimiento: string;
}
