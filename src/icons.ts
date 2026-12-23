import type Ionicons from '@expo/vector-icons/Ionicons';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Símbolos que el usuario puede elegir para una cuenta. Son 29: 5 en la primera fila + 24 (4 filas de 6).
export const ACCOUNT_ICONS = [
  'cash-outline', 'wallet-outline', 'card-outline', 'business-outline', 'briefcase-outline', 'storefront-outline',
  'home-outline', 'car-outline', 'bus-outline', 'bicycle-outline', 'airplane-outline', 'cart-outline',
  'bag-handle-outline', 'gift-outline', 'restaurant-outline', 'cafe-outline', 'heart-outline', 'medkit-outline',
  'school-outline', 'game-controller-outline', 'phone-portrait-outline', 'construct-outline', 'flash-outline', 'paw-outline',
  'people-outline', 'umbrella-outline', 'shield-checkmark-outline', 'trending-up-outline', 'diamond-outline',
] as const satisfies readonly IconName[];

export const DEFAULT_ACCOUNT_ICON: IconName = 'wallet-outline';

// Las metas de ahorro reutilizan los de las cuentas, con la bandera y el trofeo primero.
export const GOAL_ICONS = ['flag-outline', 'trophy-outline', ...ACCOUNT_ICONS] as const satisfies readonly IconName[];

export const DEFAULT_GOAL_ICON: IconName = 'flag-outline';

// Incluye los 12 símbolos de las categorías que vienen por defecto (ver migración v1 en db.ts).
const CATEGORY_ICONS = [
  'restaurant', 'cart', 'bus', 'car', 'home', 'flash', 'medkit', 'game-controller', 'bag', 'school',
  'cafe', 'gift', 'heart', 'airplane', 'bicycle', 'briefcase', 'paw', 'shirt', 'fitness', 'musical-notes',
  'wine', 'build', 'phone-portrait', 'book', 'cash', 'trending-up', 'add-circle', 'ellipsis-horizontal', 'receipt',
] as const satisfies readonly IconName[];

const FIRST_FOR = {
  expense: ['restaurant', 'cart', 'bus', 'car', 'home'],
  income: ['cash', 'trending-up', 'add-circle', 'briefcase', 'gift'],
} as const satisfies Record<string, readonly IconName[]>;

// Los símbolos más probables según el tipo van primero (la primera fila es la que se ve sin desplegar).
export const categoryIcons = (kind: 'expense' | 'income'): readonly IconName[] => {
  const first: readonly IconName[] = FIRST_FOR[kind];
  return [...first, ...CATEGORY_ICONS.filter((i) => !first.includes(i))];
};

export const DEFAULT_CATEGORY_ICON: IconName = 'ellipsis-horizontal';
