import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { ViajesEntity } from '../viajes/viajes.entity';

// Plan de pagos del viaje: lo comparten todos sus pasajeros.
// Cada cuota tiene su propio monto (la 1 suele ser más cara).
@Entity({ name: 'CuotasViaje' })
export class CuotasViajeEntity {
  @PrimaryGeneratedColumn({ name: 'IdCuota', type: 'int' })
  idCuota: number;

  // =========================
  // FKs (ids)
  // =========================

  @Column({ name: 'IdViaje', type: 'int' })
  idViaje: number;

  // =========================
  // Campos
  // =========================

  // Única por viaje (UI_NumeroCuotaViaje), también entre las dadas de baja
  @Column('int', { name: 'NumeroCuota' })
  numeroCuota: number;

  // DECIMAL como string para no perder precision
  @Column('decimal', { name: 'Monto', precision: 15, scale: 2 })
  monto: string;

  // DATE como string YYYY-MM-DD
  @Column('date', { name: 'FechaVencimiento' })
  fechaVencimiento: string;

  @Column('char', { name: 'Estado', length: 1 })
  estado: string;

  // =========================
  // Relaciones
  // =========================

  @ManyToOne(() => ViajesEntity)
  @JoinColumn({ name: 'IdViaje' })
  viaje: ViajesEntity;
}
