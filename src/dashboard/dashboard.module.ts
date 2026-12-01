import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { CuotasViajeModule } from '../cuotas-viaje/cuotas-viaje.module';

@Module({
  imports: [CuotasViajeModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule { }
