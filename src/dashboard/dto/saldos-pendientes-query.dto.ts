import { IsIn, IsInt, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  ALERTAS_MOROSIDAD,
  type AlertaMorosidad,
} from '../../cuotas-viaje/morosidad';

export class SaldosPendientesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsInt()
  idViaje?: number;

  @IsOptional()
  @IsIn(ALERTAS_MOROSIDAD, {
    message: `alertaMorosidad acepta: ${ALERTAS_MOROSIDAD.join(', ')}`,
  })
  alertaMorosidad?: AlertaMorosidad;
}
