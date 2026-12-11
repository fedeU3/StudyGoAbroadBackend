// Fecha sin hora, como la devuelve PostgreSQL para columnas DATE
export const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// Monto decimal positivo con hasta 13 enteros y 2 decimales (DECIMAL(15, 2))
export const MONTO_REGEX = /^(?!0+(\.0+)?$)\d{1,13}(\.\d{1,2})?$/;

export const ESTADOS = ['A', 'B'];

// Celular con código de país opcional: solo dígitos, sin espacios ni guiones (ej. +5493815550144)
export const CELULAR_REGEX = /^\+?\d{7,15}$/;

// Teléfono fijo o celular tal como se escribe: dígitos, espacios, guiones y paréntesis,
// con + opcional al inicio (ej. "0381 421-1234", "+54 (381) 4211234")
export const TELEFONO_REGEX = /^\+?(?=(?:\D*\d){6})[\d\s()-]+$/;

// Para @Transform de textos opcionales: un texto vacío se guarda como NULL,
// así el formulario puede borrar un dato mandando ""
export const vacioANull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const limpio = value.trim();
  return limpio === '' ? null : limpio;
};

// Fecha de hoy en formato YYYY-MM-DD
export function hoy(): string {
  return new Date().toISOString().slice(0, 10);
}

// Dia (YYYY-MM-DD) de un TIMESTAMP sin zona: pg lo devuelve como hora local,
// asi que se usan los componentes locales y no toISOString (que pasa a UTC)
export function fechaDe(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}
