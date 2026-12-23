import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Keyframe } from 'react-native-reanimated';

import type { Account } from '@/accounts';
import { formatCOP } from '@/format';
import type { IconName } from '@/icons';
import { radius, shadow, space, useTheme } from '@/theme';

type Props = {
  accounts: Account[]; // solo las activas
  total: number; // suma de las activas, para la opción «Total»
  selectedId: number | null; // null = Total
  top: number; // y del borde superior del menú, en coordenadas de la pantalla de Inicio
  onSelect: (id: number | null) => void;
  onClose: () => void;
};

const ROW = 48;
const MAX_ROWS = 5;
// Fundido + escala corta. Reanimated respeta «reducir movimiento» por defecto en las animaciones de entrada/salida.
const ENTER = new Keyframe({ from: { opacity: 0, transform: [{ scale: 0.96 }] }, to: { opacity: 1, transform: [{ scale: 1 }] } }).duration(140);
const EXIT = new Keyframe({ from: { opacity: 1, transform: [{ scale: 1 }] }, to: { opacity: 0, transform: [{ scale: 0.96 }] } }).duration(100);

function Option({ label, balance, icon, color, selected, onPress }: {
  label: string;
  balance: number;
  icon: IconName;
  color: string;
  selected: boolean;
  onPress: () => void;
}) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={`${label}, saldo ${formatCOP(balance)}`}
      style={[styles.row, selected && { backgroundColor: c.primarySoft }]}>
      <View style={[styles.badge, { backgroundColor: color + '22' }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.balance, { color: c.textMuted }]} numberOfLines={1}>
        {formatCOP(balance)}
      </Text>
      {/* Hueco fijo para el check: así los saldos quedan alineados haya o no opción activa. */}
      <View style={styles.check}>{selected && <Ionicons name="checkmark" size={18} color={c.primary} />}</View>
    </Pressable>
  );
}

// Menú desplegable bajo la píldora de cuenta de Inicio. Va como hijo directo de la pantalla (no es un Modal): el fondo
// es un Pressable invisible que cierra al tocar fuera, y Inicio sigue visible detrás. Elegir también cierra.
export function AccountSelector({ accounts, total, selectedId, top, onSelect, onClose }: Props) {
  const c = useTheme();
  const { width } = useWindowDimensions();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  return (
    <>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Cerrar selector de cuenta" />
      {/* Contenedor a todo el ancho con el menú centrado: coincide con la píldora, que está centrada en Inicio.
          box-none: solo la tarjeta recibe toques; el resto cae al fondo y cierra. */}
      <Animated.View entering={ENTER} exiting={EXIT} pointerEvents="box-none" style={[styles.anchor, { top }]}>
        <View
          accessibilityLabel="Seleccionar cuenta"
          accessibilityRole="radiogroup"
          style={[
            styles.card,
            shadow.md,
            { width: Math.min(320, width - space.md * 2), backgroundColor: c.surfaceElevated, borderColor: c.border },
          ]}>
          <ScrollView style={{ maxHeight: ROW * MAX_ROWS }}>
            <Option
              label="Total"
              balance={total}
              icon="albums-outline"
              color={c.primary}
              selected={selectedId === null}
              onPress={() => onSelect(null)}
            />
            {accounts.map((a) => (
              <Option
                key={a.id}
                label={a.name}
                balance={a.balance}
                icon={a.icon as IconName}
                color={a.color}
                selected={selectedId === a.id}
                onPress={() => onSelect(a.id)}
              />
            ))}
          </ScrollView>
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  anchor: { position: 'absolute', left: 0, right: 0, alignItems: 'center', transformOrigin: 'top' },
  card: { padding: space.xs, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: ROW, paddingHorizontal: space.sm, borderRadius: radius.md },
  badge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontSize: 16, fontWeight: '600' },
  balance: { fontSize: 14, fontVariant: ['tabular-nums'], flexShrink: 0, maxWidth: '45%' },
  check: { width: 18, height: 18 },
});
