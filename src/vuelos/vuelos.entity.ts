import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { AeropuertosEntity } from '../aeropuertos/aeropuertos.entity';

@Entity({ name: 'Vuelos' })
export class VuelosEntity {
  @PrimaryGeneratedColumn({ name: 'IdVuelo', type: 'int' })
  idVuelo: number;

  // =========================
  // FKs (ids)
  // =========================

  @Column({ name: 'AeropuertoOrigen', type: 'int' })
  idAeropuertoOrigen: number;

  @Column({ name: 'AeropuertoDestino', type: 'int' })
  idAeropuertoDestino: number;

  // =========================
  // Campos
  // =========================

  // CHAR(9) se completa con espacios: se recortan al leer
  @Column('char', {
    name: 'NumeroVuelo',
    length: 9,
    transformer: {
      to: (value: string) => value,
      from: (value: string) => value?.trim(),
    },
  })
  numeroVuelo: string;

  @Column('char', { name: 'TipoVuelo', length: 1 })
  tipoVuelo: string;

  @Column('timestamp', { name: 'Fecha' })
  fecha: Date;

  @Column('varchar', { name: 'Aerolinea', length: 100 })
  aerolinea: string;

  // Se carga a mano: los tramos nacional e internacional están en la misma reserva
  @Column('boolean', { name: 'MismaReserva', default: false })
  mismaReserva: boolean;

  // =========================
  // Relaciones
  // =========================

  @ManyToOne(() => AeropuertosEntity)
  @JoinColumn({ name: 'AeropuertoOrigen' })
  aeropuertoOrigen: AeropuertosEntity;

  @ManyToOne(() => AeropuertosEntity)
  @JoinColumn({ name: 'AeropuertoDestino' })
  aeropuertoDestino: AeropuertosEntity;
}
