import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ContactosPasajeroService } from './contactos-pasajero.service';
import { CreateContactoPasajeroDto } from './dto/create-contacto-pasajero.dto';
import { UpdateContactoPasajeroDto } from './dto/update-contacto-pasajero.dto';
import { EstadoQueryDto } from '../common/dto/estado-query.dto';
import { Auth } from '../auth/decorators/auth.decorator';

// Los contactos siempre se manejan desde su pasajero
@Controller('pasajeros/:id/contactos')
@Auth()
export class ContactosPasajeroController {
  constructor(private readonly contactosService: ContactosPasajeroService) {}

  @Get()
  getByPasajero(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: EstadoQueryDto,
  ) {
    return this.contactosService.getByPasajero(id, query.incluirBajas);
  }

  @Post()
  create(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateContactoPasajeroDto,
  ) {
    return this.contactosService.create(id, dto);
  }

  // Tambien da de baja: { "estado": "B" }
  @Patch(':idContacto')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Param('idContacto', ParseIntPipe) idContacto: number,
    @Body() dto: UpdateContactoPasajeroDto,
  ) {
    return this.contactosService.update(id, idContacto, dto);
  }
}
