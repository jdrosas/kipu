import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { Appearance, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

import { isHex } from '@/color';
import { buildColors, DEFAULT_ACCENT, type Colors } from '@/palette';
import { getSetting, setSetting } from '@/settings';

export { ACCENTS, type Colors } from '@/palette';

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { md: 12, lg: 20 } as const;

// Escala tipográfica corta. Los colores se ponen aparte (vienen del tema).
export const typography = {
  title: { fontSize: 28, fontWeight: '700' },
  heading: { fontSize: 18, fontWeight: '700' },
  body: { fontSize: 16, fontWeight: '400' },
  caption: { fontSize: 13, fontWeight: '500' },
} as const satisfies Record<string, TextStyle>;

// Resorte corto y suave de los indicadores animados (barra flotante, pestañas de Inicio). Reanimated usa
// ReduceMotion.System por defecto: con «reducir movimiento» activo en el teléfono salta directo al final.
export const spring = { damping: 26, stiffness: 300, mass: 1 };

// Sombras (iOS: shadow*, Android: elevation).
export const shadow = {
  sm: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 3, elevation: 2 },
  md: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.16, shadowRadius: 12, elevation: 8 },
} as const satisfies Record<string, ViewStyle>;

// --- Preferencias de apariencia -------------------------------------------------------------------------------
// Almacén mínimo a nivel de módulo (sin Provider ni librerías): useTheme se suscribe con useSyncExternalStore y
// todas las pantallas se redibujan al instante cuando cambia el color base o el modo.
export type ThemeMode = 'system' | 'light' | 'dark';
const MODES: ThemeMode[] = ['system', 'light', 'dark'];
const MODE_KEY = 'theme_mode';
const ACCENT_KEY = 'theme_accent';

let mode: ThemeMode = 'system';
let accent: string = DEFAULT_ACCENT;
const listeners = new Set<() => void>();

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const emit = () => listeners.forEach((cb) => cb());

export const useThemeMode = () => useSyncExternalStore(subscribe, () => mode);
export const useAccent = () => useSyncExternalStore(subscribe, () => accent);

function applyMode(m: ThemeMode) {
  mode = m;
  // RN 0.88 acepta 'light' | 'dark' | 'auto' ('auto' = seguir al sistema). `null` ya no se admite: en Android no haría nada.
  Appearance.setColorScheme(m === 'system' ? 'auto' : m);
  emit();
}

function applyAccent(hex: string) {
  accent = hex;
  emit();
}

// Cambian al instante y se guardan en settings.
export function chooseMode(db: SQLiteDatabase, m: ThemeMode) {
  applyMode(m);
  return setSetting(db, MODE_KEY, m);
}
export function chooseAccent(db: SQLiteDatabase, hex: string) {
  applyAccent(hex);
  return setSetting(db, ACCENT_KEY, hex);
}

// Se llama una vez al arrancar (ThemeGate en el layout raíz). Si algo falla o el valor es inválido, queda el de fábrica.
export async function loadTheme(db: SQLiteDatabase) {
  try {
    const m = await getSetting(db, MODE_KEY);
    const a = await getSetting(db, ACCENT_KEY);
    if (a && isHex(a)) applyAccent(a);
    if (m && m !== 'system' && MODES.includes(m as ThemeMode)) applyMode(m as ThemeMode);
  } catch {
    // ponytail: sin preferencias legibles se usa el tema por defecto; no vale la pena avisar.
  }
}

// Paleta según el modo (claro/oscuro del teléfono o el elegido en Ajustes) y el color base elegido.
export function useTheme(): Colors {
  const dark = useColorScheme() === 'dark';
  return buildColors(useAccent(), dark);
}
