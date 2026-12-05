import { IntersectionType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { EstadoQueryDto } from '../../common/dto/estado-query.dto';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ALERTAS_MOROSIDAD } from '../../cuotas-viaje/morosidad';
import { ESTADOS_INFO } from '../completitud';

// Acepta "AMARILLO,ROJO" y también el parámetro repetido (?alertaMorosidad=AMARILLO&alertaMorosidad=ROJO)
const separarPorComas =
  (campo: string) =>
  ({ obj }: { obj: Record<string, unknown> }) => {
    const valor = obj[campo];
    const partes = (Array.isArray(valor) ? valor : [valor]).flatMap((parte) =>
      String(parte).split(','),
    );
    return partes.map((parte) => parte.trim()).filter(Boolean);
  };

const aBooleano =
  (campo: string) =>
  ({ obj }: { obj: Record<string, unknown> }) =>
    obj[campo] === 'true' || obj[campo] === true;

export class PasajerosQueryDto extends IntersectionType(
  PaginationQueryDto,
  EstadoQueryDto,
) {
  // Busca en apellido, nombres, DNI y email
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsInt()
  idInstitucion?: number;

  @IsOptional()
  @IsInt()
  idProvincia?: number;

  // Uno o varios de AL_DIA, AMARILLO, ROJO
  @IsOptional()
  @Transform(separarPorComas('alertaMorosidad'))
  @IsIn(ALERTAS_MOROSIDAD, {
    each: true,
    message: `alertaMorosidad acepta: ${ALERTAS_MOROSIDAD.join(', ')}`,
  })
  alertaMorosidad?: string[];

  // Pasajeros con al menos una cuota (de cualquier viaje) que vence en ese mes
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'mesVencimiento debe tener formato YYYY-MM',
  })
  mesVencimiento?: string;

  // Con mesVencimiento: deja afuera a los que ya pagaron todas las cuotas de ese mes
  @IsOptional()
  @Transform(aBooleano('soloPendientes'))
  @IsBoolean()
  soloPendientes?: boolean;

  // Uno o varios de COMPLETA, BASICA, INCOMPLETA
  @IsOptional()
  @Transform(separarPorComas('estadoInfo'))
  @IsIn(ESTADOS_INFO, {
    each: true,
    message: `estadoInfo acepta: ${ESTADOS_INFO.join(', ')}`,
  })
  estadoInfo?: string[];

  // Atajo de estadoInfo=BASICA,INCOMPLETA
  @IsOptional()
  @Transform(aBooleano('soloIncompletos'))
  @IsBoolean()
  soloIncompletos?: boolean;

  // Para imprimir: todos los que pasan los filtros, sin paginar (ignora page y limit)
  @IsOptional()
  @Transform(aBooleano('todos'))
  @IsBoolean()
  todos?: boolean;
}
