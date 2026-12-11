import { IsInt, IsOptional, IsString, Matches } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { FECHA_REGEX } from '../../common/validators/formats';

// Filtros del listado general de pagos (GET /pagos)
export class PagosQueryDto extends PaginationQueryDto {
  // Busca en nombres, apellido y DNI del pasajero. Con varias palabras, tienen que estar todas
  // (ej. "martina lopez")
  @IsOptional()
  @IsString()
  search?: string;

  // Institución del pasajero
  @IsOptional()
  @IsInt()
  idInstitucion?: number;

  @IsOptional()
  @IsInt()
  idViaje?: number;

  @IsOptional()
  @IsInt()
  idMedioDePago?: number;

  // Rango de fechas de pago, inclusivo en los dos extremos
  @IsOptional()
  @Matches(FECHA_REGEX, { message: 'fechaDesde debe tener formato YYYY-MM-DD' })
  fechaDesde?: string;

  @IsOptional()
  @Matches(FECHA_REGEX, { message: 'fechaHasta debe tener formato YYYY-MM-DD' })
  fechaHasta?: string;
}
