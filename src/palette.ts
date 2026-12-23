import { ensureContrast, onColor, withAlpha } from '@/color';

// Acento dorado del ícono: fijo, no cambia con el color base.
export const GOLD = '#F5B50A';

// Colores base elegibles en Ajustes → Apariencia. Cada uno se ajusta por modo (ver buildColors).
export const ACCENTS = [
  { name: 'Esmeralda', hex: '#0A9A63' },
  { name: 'Índigo', hex: '#4F46E5' },
  { name: 'Azul', hex: '#2563EB' },
  { name: 'Turquesa', hex: '#0891B2' },
  { name: 'Naranja', hex: '#EA7A0A' },
  { name: 'Rosa', hex: '#DB2777' },
  { name: 'Violeta', hex: '#9333EA' },
  { name: 'Coral', hex: '#E8503A' },
] as const;
export const DEFAULT_ACCENT: string = ACCENTS[0].hex;

export type Colors = {
  background: string; // fondo de pantalla
  surface: string; // tarjetas y filas
  surfaceElevated: string; // paneles sobre las tarjetas (barra flotante, hojas)
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  onPrimary: string; // texto/ícono sobre `primary`
  primarySoft: string; // `primary` translúcido: fondo de chips y selección
  gold: string;
  income: string;
  expense: string;
};

type Neutrals = Pick<Colors, 'background' | 'surface' | 'surfaceElevated' | 'text' | 'textMuted' | 'border' | 'income' | 'expense'>;

const light: Neutrals = {
  background: '#F2F5F3',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  text: '#0F1714',
  textMuted: '#55615B',
  border: '#E1E7E4',
  income: '#3F7D0B', // verde lima: se distingue del esmeralda del acento
  expense: '#D1204A',
};

const dark: Neutrals = {
  background: '#0B100E',
  surface: '#141A17',
  surfaceElevated: '#1C2420',
  text: '#EDF2EF',
  textMuted: '#98A59E',
  border: '#26302B',
  income: '#A3E635',
  expense: '#FF7A8A',
};

const cache = new Map<string, Colors>();

// Paleta completa a partir del color base y el modo. En claro el primary se oscurece solo si hace falta para
// llegar a 3:1 contra el fondo (elementos de UI); en oscuro se aclara hasta 4.5:1 (también se usa como texto).
export function buildColors(accent: string, isDark: boolean): Colors {
  const key = accent + (isDark ? 'd' : 'l');
  let c = cache.get(key);
  if (!c) {
    const n = isDark ? dark : light;
    // Se compara contra la capa más cercana en luminosidad al primary (la más exigente).
    const primary = isDark
      ? ensureContrast(accent, n.surfaceElevated, 4.5, true)
      : ensureContrast(accent, n.background, 3, false);
    c = {
      ...n,
      primary,
      onPrimary: onColor(primary),
      primarySoft: withAlpha(primary, isDark ? 0.22 : 0.14),
      gold: GOLD,
    };
    cache.set(key, c);
  }
  return c;
}
