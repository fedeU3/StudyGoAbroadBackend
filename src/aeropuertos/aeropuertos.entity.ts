import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// El nombre de la tabla en DB es "Aeropuetos" (sic)
@Entity({ name: 'Aeropuetos' })
export class AeropuertosEntity {
  @PrimaryGeneratedColumn({ name: 'IdAeropuerto', type: 'int' })
  idAeropuerto: number;

  // ===== Campos =====
  @Column('varchar', { name: 'Aeropuerto', length: 120 })
  aeropuerto: string;

  @Column('char', {
    name: 'CodigoIATA',
    length: 3,
    transformer: {
      to: (value: string) => value,
      from: (value: string) => value?.trim(),
    },
  })
  codigoIATA: string;
}
