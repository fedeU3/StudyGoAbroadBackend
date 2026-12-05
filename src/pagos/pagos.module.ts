import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PagosController } from './pagos.controller';
import { PagosService } from './pagos.service';
import { PagosEntity } from './pagos.entity';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';
import { ViajesPasajerosEntity } from '../viajes-pasajeros/viajes-pasajeros.entity';
import { ViajesEntity } from '../viajes/viajes.entity';
import { CuotasViajeEntity } from '../cuotas-viaje/cuotas-viaje.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PagosEntity,
      PasajerosEntity,
      ViajesPasajerosEntity,
      ViajesEntity,
      CuotasViajeEntity,
    ]),
  ],
  controllers: [PagosController],
  providers: [PagosService],
  exports: [PagosService],
})
export class PagosModule {}
