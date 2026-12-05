import { getMetadataArgsStorage } from 'typeorm';

import { RolesEntity } from './roles.entity';

describe('RolesEntity', () => {
  const columna = getMetadataArgsStorage().columns.find(
    (c) => c.target === RolesEntity && c.propertyName === 'rol',
  );
  const transformer = columna?.options.transformer as {
    from: (value: string | null) => string | null;
  };

  it('lee el rol en mayúsculas, como el enum Role', () => {
    expect(transformer.from('Editor')).toBe('EDITOR');
    expect(transformer.from('Lector')).toBe('LECTOR');
  });

  it('deja pasar null', () => {
    expect(transformer.from(null)).toBeNull();
  });
});
