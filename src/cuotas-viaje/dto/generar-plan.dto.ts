import { IsInt, Matches, Max, Min } from 'class-validator';
import { FECHA_REGEX, MONTO_REGEX } from '../../common/validators/formats';

// Arma el plan: la cuota 1 con su monto y el resto del MontoTotalViaje del programa
// en partes iguales, con vencimientos mensuales
export class GenerarPlanDto {
  @IsInt()
  @Min(1)
  @Max(60)
  cantidadCuotas: number;

  @Matches(MONTO_REGEX, {
    message:
      'montoPrimeraCuota debe ser un decimal positivo, por ejemplo "1500.00"',
  })
  montoPrimeraCuota: string;

  // Las siguientes vencen el mismo día de cada mes
  @Matches(FECHA_REGEX, {
    message: 'fechaPrimerVencimiento debe tener formato YYYY-MM-DD',
  })
  fechaPrimerVencimiento: string;
}
