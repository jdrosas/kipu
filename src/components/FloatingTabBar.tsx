import type { Tabs } from 'expo-router';
import { type ComponentProps, type ReactNode, useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { withAlpha } from '@/color';
import { TAB_BAR_GAP, TAB_BAR_HEIGHT } from '@/tabBarSpace';
import { shadow, space, useTheme } from '@/theme';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const PAD = 6; // margen interior de la píldora
const PILL_INSET = 4; // la pastilla activa es un poco más angosta que su pestaña
// Resorte corto y suave. Reanimated usa ReduceMotion.System por defecto: con «reducir movimiento» activo en el
// teléfono las animaciones saltan directo al final, sin código extra.
const SPRING = { damping: 26, stiffness: 300, mass: 1 };

// El `tabBarHideOnKeyboard` de React Navigation solo lo lee la barra por defecto; con una propia hay que ocultarla a mano.
// ponytail: eventos Did* en ambas plataformas (la app es solo Android).
function useKeyboardShown() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return shown;
}

function Item({ label, focused, icon, onPress, onLongPress }: {
  label: string;
  focused: boolean;
  icon: ReactNode;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const c = useTheme();
  const press = useSharedValue(1);
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: press.get() }] }));
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => press.set(withTiming(0.92, { duration: 90 }))}
      onPressOut={() => press.set(withSpring(1, SPRING))}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      style={styles.item}>
      <Animated.View style={[styles.itemInner, scale]}>
        {icon}
        <Text style={[styles.label, { color: focused ? c.text : c.textMuted, fontWeight: focused ? '700' : '600' }]} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

// Barra inferior flotante: píldora translúcida (sin desenfoque), con borde fino y sombra. La pastilla de la pestaña
// activa se desliza entre pestañas. Va en position absolute: el contenido de las pantallas pasa por debajo
// (reservan el espacio con useTabBarSpace).
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BarProps) {
  const c = useTheme();
  const keyboard = useKeyboardShown();
  const [width, setWidth] = useState(0);
  const itemW = width / state.routes.length;

  // `progress` es el índice (fraccionario mientras anima); iniciar en el índice actual evita que la pastilla "entre" al montar.
  const progress = useSharedValue(state.index);
  useEffect(() => {
    progress.set(withSpring(state.index, SPRING));
  }, [state.index, progress]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: progress.get() * itemW }] }));

  if (keyboard) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { left: space.md + insets.left, right: space.md + insets.right, bottom: insets.bottom + TAB_BAR_GAP }]}>
      <View
        accessibilityRole="tablist"
        style={[styles.bar, shadow.md, { backgroundColor: withAlpha(c.surfaceElevated, 0.94), borderColor: c.border }]}>
        <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          <Animated.View
            pointerEvents="none"
            style={[styles.pill, { left: PILL_INSET, width: Math.max(itemW - PILL_INSET * 2, 0), backgroundColor: c.primarySoft }, pill]}
          />
          {state.routes.map((route, i) => {
            const { options } = descriptors[route.key];
            const focused = state.index === i;
            return (
              <Item
                key={route.key}
                label={options.title ?? route.name}
                focused={focused}
                icon={options.tabBarIcon?.({ focused, color: focused ? c.primary : c.textMuted, size: 24 })}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                }}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute' },
  bar: { height: TAB_BAR_HEIGHT, borderRadius: TAB_BAR_HEIGHT / 2, borderWidth: StyleSheet.hairlineWidth, padding: PAD },
  row: { flex: 1, flexDirection: 'row' },
  pill: { position: 'absolute', top: 0, bottom: 0, borderRadius: (TAB_BAR_HEIGHT - PAD * 2) / 2 },
  item: { flex: 1 },
  itemInner: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11 },
});
