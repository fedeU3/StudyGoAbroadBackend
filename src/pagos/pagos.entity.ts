import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { PasajerosEntity } from '../pasajeros/pasajeros.entity';
import { MediosDePagoEntity } from '../medios-de-pago/medios-de-pago.entity';

// PK compuesta: ("IdPago", "IdPasajero")
@Entity({ name: 'Pagos' })
export class PagosEntity {
  @PrimaryGeneratedColumn({ name: 'IdPago', type: 'int' })
  idPago: number;

  // =========================
  // FKs (ids)
  // =========================

  @PrimaryColumn({ name: 'IdPasajero', type: 'int' })
  idPasajero: number;

  // Con IdPasajero identifica la inscripción (FK compuesta a ViajesPasajeros).
  // NULL en los pagos cargados antes del plan de cuotas.
  @Column({ name: 'IdViaje', type: 'int', nullable: true })
  idViaje: number | null;

  @Column({ name: 'IdMedioDePago', type: 'int' })
  idMedioDePago: number;

  // =========================
  // Campos
  // =========================

  // Solo en pagos viejos: los nuevos se aplican a las cuotas por orden de vencimiento
  @Column('int', { name: 'NumeroCuota', nullable: true })
  numeroCuota: number | null;

  // DECIMAL como string para no perder precision
  @Column('decimal', { name: 'MontoAbonado', precision: 15, scale: 2 })
  montoAbonado: string;

  @Column('timestamp', { name: 'FechaPago' })
  fechaPago: Date;

  // =========================
  // Relaciones
  // =========================

  @ManyToOne(() => PasajerosEntity, (pasajero) => pasajero.pagos)
  @JoinColumn({ name: 'IdPasajero' })
  pasajero: PasajerosEntity;

  @ManyToOne(() => MediosDePagoEntity)
  @JoinColumn({ name: 'IdMedioDePago' })
  medioDePago: MediosDePagoEntity;
}
