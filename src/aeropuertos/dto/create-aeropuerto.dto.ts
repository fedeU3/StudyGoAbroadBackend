import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class CreateAeropuertoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  aeropuerto: string;

  // Se normaliza antes de validar, así "eze " también se acepta
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[A-Z]{3}$/, { message: 'El código IATA debe tener 3 letras' })
  codigoIATA: string;
}
