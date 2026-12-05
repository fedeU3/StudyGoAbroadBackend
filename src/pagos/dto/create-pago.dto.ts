import { IsInt, IsISO8601, Matches } from 'class-validator';
import { MONTO_REGEX } from '../../common/validators/formats';

// El pago no indica cuota: se aplica a las cuotas del viaje por orden de vencimiento,
// así un pago puede cubrir varias cuotas o dejar una parcial
export class CreatePagoDto {
  // Viaje en el que está inscripto el pasajero de la ruta
  @IsInt()
  idViaje: number;

  @IsInt()
  idMedioDePago: number;

  // String decimal positivo, por ejemplo "1500.00"
  @Matches(MONTO_REGEX, {
    message: 'montoAbonado debe ser un decimal positivo, por ejemplo "1500.00"',
  })
  montoAbonado: string;

  // ISO 8601, no futura (se valida en el service)
  @IsISO8601()
  fechaPago: string;
}
