import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { IconName } from '@/accounts';
import { space, useTheme } from '@/theme';

const COLUMNS = 6;
const FIRST_ROW = COLUMNS - 1; // el último lugar de la primera fila es el botón «+»

type Props = { icons: readonly IconName[]; value: string; color: string; onChange: (icon: IconName) => void };

// Primera fila siempre visible + botón para desplegar el resto. Todas las filas tienen 6 columnas
// con `space-between`, así los bordes izquierdo y derecho quedan alineados.
export function IconPicker({ icons, value, color, onChange }: Props) {
  const c = useTheme();
  const [open, setOpen] = useState(false);

  const head = icons.slice(0, FIRST_ROW);
  // Si el símbolo elegido no cabe en la primera fila, lo mostramos en el último lugar para que se vea.
  const firstRow = !open && !head.includes(value as IconName) ? [...head.slice(0, -1), value as IconName] : head;

  const rest = open ? icons.slice(FIRST_ROW) : [];
  const rows: (IconName | null)[][] = [];
  for (let i = 0; i < rest.length; i += COLUMNS) {
    const row: (IconName | null)[] = rest.slice(i, i + COLUMNS);
    while (row.length < COLUMNS) row.push(null); // relleno para mantener las columnas alineadas
    rows.push(row);
  }

  const renderIcon = (name: IconName) => {
    const selected = name === value;
    return (
      <Pressable
        key={name}
        onPress={() => onChange(name)}
        accessibilityRole="button"
        accessibilityLabel={`Símbolo ${name.replace('-outline', '').replace(/-/g, ' ')}`}
        accessibilityState={{ selected }}
        style={[
          styles.button,
          { borderColor: selected ? color : c.border, backgroundColor: selected ? color + '22' : c.surface },
        ]}>
        <Ionicons name={name} size={22} color={selected ? color : c.textMuted} />
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {firstRow.map(renderIcon)}
        <Pressable
          onPress={() => setOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Ver menos símbolos' : 'Ver más símbolos'}
          accessibilityState={{ expanded: open }}
          style={[styles.button, styles.toggle, { borderColor: c.primary }]}>
          <Ionicons name={open ? 'remove' : 'add'} size={24} color={c.primary} />
        </Pressable>
      </View>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((name, i) => (name ? renderIcon(name) : <View key={`pad-${i}`} style={styles.button} />))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  button: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  toggle: { borderStyle: 'dashed' },
});
