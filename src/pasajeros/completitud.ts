// Indicador de completitud de los datos del pasajero. Funciones puras: no tocan la base.
//
// COMPLETA (verde): todos los campos del pasajero y de sus contactos activos están cargados.
// BASICA (amarillo): tiene lo básico (pasaporte, ETA, autorización y asistencia hechas,
//   y al menos 2 contactos activos), pero le falta algún otro campo.
// INCOMPLETA (rojo): le falta algo de lo básico.

export const ESTADOS_INFO = ['COMPLETA', 'BASICA', 'INCOMPLETA'] as const;
export type EstadoInfo = (typeof ESTADOS_INFO)[number];

export const MINIMO_CONTACTOS = 2;

// Campos del pasajero que se miden, en el orden en que se informan
export const CAMPOS_PASAJERO = [
  'idFactura',
  'idPasaporte',
  'nombres',
  'apellido',
  'dni',
  'fechaNacimiento',
  'nacionalidad',
  'domicilio',
  'email',
  'alergia',
  'dieta',
  'linkETA',
  'etaHecha',
  'linkAutorizacion',
  'tipoAutorizacion',
  'autorizacionHecha',
  'asistenciaViajero',
  'asistenciaHecha',
] as const;

export const CAMPOS_CONTACTO = [
  'nombres',
  'apellido',
  'celular',
  'email',
  'domicilio',
  'ocupacionLaboral',
] as const;

// Lo básico: si falta algo de esto el pasajero queda INCOMPLETA
const CAMPOS_BASICOS = [
  'idPasaporte',
  'etaHecha',
  'autorizacionHecha',
  'asistenciaHecha',
] as const;

type Valor = string | number | boolean | null | undefined;

export type ContactoCompletitud = {
  idContacto: number;
  estado: string;
} & Record<(typeof CAMPOS_CONTACTO)[number], Valor>;

export type PasajeroCompletitud = Record<
  (typeof CAMPOS_PASAJERO)[number],
  Valor
> & {
  contactos: ContactoCompletitud[];
};

// Un trámite en false cuenta como faltante, igual que un texto vacío
function falta(valor: Valor) {
  return (
    valor === null ||
    valor === undefined ||
    valor === false ||
    (typeof valor === 'string' && !valor.trim())
  );
}

// camposFaltantes usa los nombres de la API. Los de un contacto van como
// `contactos.<idContacto>.<campo>` y la falta de contactos como `contactos`.
export function completitud(pasajero: PasajeroCompletitud): {
  estadoInfo: EstadoInfo;
  camposFaltantes: string[];
} {
  const activos = pasajero.contactos.filter(
    (contacto) => contacto.estado === 'A',
  );

  const camposFaltantes: string[] = CAMPOS_PASAJERO.filter((campo) =>
    falta(pasajero[campo]),
  );
  if (activos.length < MINIMO_CONTACTOS) camposFaltantes.push('contactos');
  for (const contacto of activos) {
    for (const campo of CAMPOS_CONTACTO) {
      if (falta(contacto[campo]))
        camposFaltantes.push(`contactos.${contacto.idContacto}.${campo}`);
    }
  }

  const faltaLoBasico =
    CAMPOS_BASICOS.some((campo) => falta(pasajero[campo])) ||
    activos.length < MINIMO_CONTACTOS;

  let estadoInfo: EstadoInfo = 'COMPLETA';
  if (faltaLoBasico) estadoInfo = 'INCOMPLETA';
  else if (camposFaltantes.length) estadoInfo = 'BASICA';

  return { estadoInfo, camposFaltantes };
}
