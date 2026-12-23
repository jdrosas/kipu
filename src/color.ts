export const COLOR_PRESETS = ['#4F46E5', '#0EA5E9', '#14B8A6', '#16A34A', '#EAB308', '#F97316', '#E11D48', '#8B5CF6'];

// h: 0-360, s y l: 0-100
export type HSL = { h: number; s: number; l: number };

export const isHex = (t: string) => /^#[0-9A-Fa-f]{6}$/.test(t);

export function hslToHex({ h, s, l }: HSL): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * v).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

// Contraste WCAG 2.x (1 a 21) entre dos colores #RRGGBB.
export function luminance(hex: string): number {
  const lin = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5);
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Color con transparencia: #RRGGBB + alpha 0-1 → #RRGGBBAA
export const withAlpha = (hex: string, alpha: number) =>
  hex + Math.round(alpha * 255).toString(16).padStart(2, '0').toUpperCase();

const INK = '#0B1210'; // «casi negro» para texto sobre colores claros
// Blanco o casi negro, el que más contraste dé sobre `bg`.
export const onColor = (bg: string) => (contrast(bg, '#FFFFFF') >= contrast(bg, INK) ? '#FFFFFF' : INK);

// Mueve la luminosidad de `hex` (claro si `lighten`, oscuro si no) hasta alcanzar `min` de contraste contra `against`.
// Si ya cumple, lo devuelve sin tocar. Mantiene tono y saturación.
export function ensureContrast(hex: string, against: string, min: number, lighten: boolean): string {
  const hsl = hexToHsl(hex);
  let out = hex;
  for (let l = hsl.l; contrast(out, against) < min && l > 0 && l < 100; ) {
    l += lighten ? 1 : -1;
    out = hslToHex({ ...hsl, l });
  }
  return out;
}

export function hexToHsl(hex: string): HSL {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;

  let h = 0;
  if (d !== 0) {
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}
