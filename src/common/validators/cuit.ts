import { registerDecorator, ValidationOptions } from 'class-validator';

// CUIT con guiones: 2 dígitos de tipo, 8 de número y el dígito verificador (ej. 30-12345678-1)
export const CUIT_REGEX = /^\d{2}-\d{8}-\d$/;

const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

// Dígito verificador de AFIP: 11 - (suma ponderada % 11); 11 → 0 y 10 → 9
export function esCuitValido(cuit: string): boolean {
  if (!CUIT_REGEX.test(cuit)) return false;
  const digitos = cuit.replace(/-/g, '');
  const suma = PESOS.reduce((s, peso, i) => s + peso * Number(digitos[i]), 0);
  const resto = 11 - (suma % 11);
  const verificador = resto === 11 ? 0 : resto === 10 ? 9 : resto;
  return verificador === Number(digitos[10]);
}

// Para @Transform: "" pasa a null, y 11 dígitos (con o sin espacios, puntos o guiones)
// se guardan siempre como XX-XXXXXXXX-X
export const normalizarCuit = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim();
  if (limpio === '') return null;
  const digitos = limpio.replace(/[\s.-]/g, '');
  return /^\d{11}$/.test(digitos)
    ? `${digitos.slice(0, 2)}-${digitos.slice(2, 10)}-${digitos.slice(10)}`
    : limpio;
};

export function IsCuit(opciones?: ValidationOptions) {
  return (objeto: object, propiedad: string) =>
    registerDecorator({
      name: 'isCuit',
      target: objeto.constructor,
      propertyName: propiedad,
      options: {
        message: `${propiedad} debe ser un CUIT válido con formato XX-XXXXXXXX-X`,
        ...opciones,
      },
      validator: {
        validate: (valor: unknown) =>
          typeof valor === 'string' && esCuitValido(valor),
      },
    });
}
