import { Controller, Get, Query } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { SaldosPendientesQueryDto } from './dto/saldos-pendientes-query.dto';
import { Auth } from '../auth/decorators/auth.decorator';

@Controller('dashboard')
@Auth()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) { }

  @Get()
  getResumen() {
    return this.dashboardService.getResumen();
  }

  @Get('saldos-pendientes')
  getSaldosPendientes(@Query() query: SaldosPendientesQueryDto) {
    return this.dashboardService.getSaldosPendientes(query);
  }
}
