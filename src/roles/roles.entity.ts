import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'Roles' })
export class RolesEntity {
  @PrimaryGeneratedColumn({ name: 'IdRol', type: 'int' })
  idRol: number;

  // La tabla guarda "Editor" y "Lector": se leen en mayúsculas para que la API
  // devuelva los valores del enum Role (EDITOR, LECTOR)
  @Column('varchar', {
    name: 'Rol',
    length: 20,
    transformer: {
      to: (value: string) => value,
      from: (value: string | null) => value?.toUpperCase() ?? value,
    },
  })
  rol: string;
}
