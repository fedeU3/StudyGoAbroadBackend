import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactosPasajeroController } from './contactos-pasajero.controller';
import { ContactosPasajeroService } from './contactos-pasajero.service';
import { ContactosPasajeroEntity } from './contactos-pasajero.entity';
import { PasajerosEntity } from '../pasajeros/pasajeros.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ContactosPasajeroEntity, PasajerosEntity]),
  ],
  controllers: [ContactosPasajeroController],
  providers: [ContactosPasajeroService],
  exports: [ContactosPasajeroService],
})
export class ContactosPasajeroModule {}
