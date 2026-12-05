import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CuotasViajeController } from './cuotas-viaje.controller';
import { CuotasViajeService } from './cuotas-viaje.service';
import { MorosidadService } from './morosidad.service';
import { CuotasViajeEntity } from './cuotas-viaje.entity';
import { ViajesEntity } from '../viajes/viajes.entity';
import { ViajesPasajerosEntity } from '../viajes-pasajeros/viajes-pasajeros.entity';
import { PagosEntity } from '../pagos/pagos.entity';

// MorosidadService se exporta: lo usan pasajeros, viajes y dashboard
@Module({
  imports: [
    TypeOrmModule.forFeature([
      CuotasViajeEntity,
      ViajesEntity,
      ViajesPasajerosEntity,
      PagosEntity,
    ]),
  ],
  controllers: [CuotasViajeController],
  providers: [CuotasViajeService, MorosidadService],
  exports: [CuotasViajeService, MorosidadService],
})
export class CuotasViajeModule {}
