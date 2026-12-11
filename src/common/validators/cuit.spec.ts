import { esCuitValido, normalizarCuit } from './cuit';

describe('esCuitValido', () => {
  it.each(['30-71234567-1', '20-12345678-6', '27-12345678-0'])(
    'acepta %s (dígito verificador correcto)',
    (cuit) => expect(esCuitValido(cuit)).toBe(true),
  );

  it('rechaza un dígito verificador incorrecto', () => {
    expect(esCuitValido('30-71234567-2')).toBe(false);
  });

  it('rechaza un formato distinto de XX-XXXXXXXX-X', () => {
    expect(esCuitValido('30712345671')).toBe(false);
    expect(esCuitValido('30-7123456-71')).toBe(false);
    expect(esCuitValido('AB-71234567-1')).toBe(false);
  });
});

describe('normalizarCuit', () => {
  const n = (value: unknown) => normalizarCuit({ value });

  it('agrega los guiones a 11 dígitos', () => {
    expect(n('30712345671')).toBe('30-71234567-1');
    expect(n(' 30 71234567 1 ')).toBe('30-71234567-1');
    expect(n('30.712.345.67-1')).toBe('30-71234567-1');
  });

  it('un texto vacío pasa a null', () => {
    expect(n('   ')).toBeNull();
  });

  it('deja como está lo que no son 11 dígitos, para que lo rechace la validación', () => {
    expect(n('30-7123-1')).toBe('30-7123-1');
    expect(n(null)).toBeNull();
  });
});
