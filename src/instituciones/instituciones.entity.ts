import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { CiudadesEntity } from '../ciudades/ciudades.entity';
import { ProvinciasEntity } from '../provincias/provincias.entity';
import { PaisesEntity } from '../paises/paises.entity';

@Entity({ name: 'Institucion' })
export class InstitucionesEntity {
  @PrimaryGeneratedColumn({ name: 'IdInstitucion', type: 'int' })
  idInstitucion: number;

  // =========================
  // FKs (ids)
  // =========================

  @Column({ name: 'IdCiudad', type: 'int' })
  idCiudad: number;

  @Column({ name: 'IdProvincia', type: 'int' })
  idProvincia: number;

  @Column({ name: 'IdPais', type: 'int' })
  idPais: number;

  // =========================
  // Campos
  // =========================

  @Column('varchar', { name: 'Institucion', length: 100 })
  institucion: string;

  // Datos de contacto: opcionales, las instituciones viejas no los tienen
  @Column('varchar', { name: 'PersonaContacto', length: 100, nullable: true })
  personaContacto: string | null;

  @Column('varchar', { name: 'Direccion', length: 150, nullable: true })
  direccion: string | null;

  @Column('varchar', { name: 'Email', length: 120, nullable: true })
  email: string | null;

  @Column('varchar', { name: 'Telefono', length: 30, nullable: true })
  telefono: string | null;

  // Con guiones: XX-XXXXXXXX-X
  @Column('varchar', { name: 'CUIT', length: 13, nullable: true })
  cuit: string | null;

  @Column('char', { name: 'Estado', length: 1 })
  estado: string;

  // =========================
  // Relaciones
  // =========================

  // FK compuesta: IdProvincia tambien la usa la relacion con Provincias
  @ManyToOne(() => CiudadesEntity)
  @JoinColumn([
    { name: 'IdCiudad', referencedColumnName: 'idCiudad' },
    { name: 'IdProvincia', referencedColumnName: 'idProvincia' },
  ])
  ciudad: CiudadesEntity;

  @ManyToOne(() => ProvinciasEntity)
  @JoinColumn({ name: 'IdProvincia' })
  provincia: ProvinciasEntity;

  @ManyToOne(() => PaisesEntity)
  @JoinColumn({ name: 'IdPais' })
  pais: PaisesEntity;
}
