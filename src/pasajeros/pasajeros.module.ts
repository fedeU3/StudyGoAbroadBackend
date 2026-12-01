import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasajerosController } from './pasajeros.controller';
import { PasajerosService } from './pasajeros.service';
import { PasajerosEntity } from './pasajeros.entity';
import { CuotasViajeModule } from '../cuotas-viaje/cuotas-viaje.module';

@Module({
  imports: [TypeOrmModule.forFeature([PasajerosEntity]), CuotasViajeModule],
  controllers: [PasajerosController],
  providers: [PasajerosService],
  exports: [PasajerosService],
})
export class PasajerosModule { }
