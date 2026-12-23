import { useColorScheme } from 'react-native';

const light = {
  background: '#F5F6FA',
  surface: '#FFFFFF',
  text: '#14161F',
  textMuted: '#6B7280',
  border: '#E4E6EE',
  primary: '#4F46E5',
  income: '#16A34A',
  expense: '#E11D48',
};

export type Colors = { [K in keyof typeof light]: string };

const dark: Colors = {
  background: '#0E1017',
  surface: '#1A1D28',
  text: '#F3F4F8',
  textMuted: '#9AA0B2',
  border: '#2A2E3D',
  primary: '#818CF8',
  income: '#4ADE80',
  expense: '#FB7185',
};

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { md: 12, lg: 20 } as const;

// Devuelve la paleta según el modo claro/oscuro del teléfono.
export const useTheme = (): Colors => (useColorScheme() === 'dark' ? dark : light);
