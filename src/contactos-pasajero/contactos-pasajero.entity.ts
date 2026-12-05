import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { PasajerosEntity } from '../pasajeros/pasajeros.entity';

export const TIPOS_CONTACTO = ['PADRE', 'MADRE', 'TUTOR'];

// Padres o tutores del pasajero. Solo Celular es obligatorio: el resto se
// completa después y lo mide el indicador de completitud del pasajero.
@Entity({ name: 'ContactosPasajero' })
export class ContactosPasajeroEntity {
  @PrimaryGeneratedColumn({ name: 'IdContacto', type: 'int' })
  idContacto: number;

  // =========================
  // FKs (ids)
  // =========================

  @Column({ name: 'IdPasajero', type: 'int' })
  idPasajero: number;

  // =========================
  // Campos
  // =========================

  // PADRE | MADRE | TUTOR (check CK_TipoContacto)
  @Column('varchar', { name: 'Tipo', length: 5 })
  tipo: string;

  @Column('varchar', { name: 'Nombres', length: 30 })
  nombres: string;

  @Column('varchar', { name: 'Apellido', length: 30 })
  apellido: string;

  @Column('varchar', { name: 'Celular', length: 20 })
  celular: string;

  @Column('varchar', { name: 'Email', length: 120, nullable: true })
  email: string | null;

  @Column('varchar', { name: 'Domicilio', length: 120, nullable: true })
  domicilio: string | null;

  @Column('varchar', { name: 'OcupacionLaboral', length: 60, nullable: true })
  ocupacionLaboral: string | null;

  @Column('char', { name: 'Estado', length: 1 })
  estado: string;

  // =========================
  // Relaciones
  // =========================

  @ManyToOne(() => PasajerosEntity, (pasajero) => pasajero.contactos)
  @JoinColumn({ name: 'IdPasajero' })
  pasajero: PasajerosEntity;
}
