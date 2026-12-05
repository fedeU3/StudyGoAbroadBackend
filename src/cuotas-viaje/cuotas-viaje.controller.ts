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
import { CuotasViajeService } from './cuotas-viaje.service';
import { CreateCuotaViajeDto } from './dto/create-cuota-viaje.dto';
import { UpdateCuotaViajeDto } from './dto/update-cuota-viaje.dto';
import { GenerarPlanDto } from './dto/generar-plan.dto';
import { EstadoQueryDto } from '../common/dto/estado-query.dto';
import { Auth } from '../auth/decorators/auth.decorator';

// El plan de cuotas y el estado de cuenta se manejan desde el viaje
@Controller('viajes/:id')
@Auth()
export class CuotasViajeController {
  constructor(private readonly cuotasService: CuotasViajeService) {}

  @Get('cuotas')
  getPlan(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: EstadoQueryDto,
  ) {
    return this.cuotasService.getPlan(id, query.incluirBajas);
  }

  @Post('cuotas')
  create(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateCuotaViajeDto,
  ) {
    return this.cuotasService.create(id, dto);
  }

  @Post('cuotas/generar')
  generar(@Param('id', ParseIntPipe) id: number, @Body() dto: GenerarPlanDto) {
    return this.cuotasService.generar(id, dto);
  }

  // Tambien da de baja: { "estado": "B" }
  @Patch('cuotas/:idCuota')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Param('idCuota', ParseIntPipe) idCuota: number,
    @Body() dto: UpdateCuotaViajeDto,
  ) {
    return this.cuotasService.update(id, idCuota, dto);
  }

  @Get('pasajeros/:idPasajero/estado-cuenta')
  estadoCuenta(
    @Param('id', ParseIntPipe) id: number,
    @Param('idPasajero', ParseIntPipe) idPasajero: number,
  ) {
    return this.cuotasService.estadoCuenta(id, idPasajero);
  }
}
