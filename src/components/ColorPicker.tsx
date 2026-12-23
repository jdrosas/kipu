import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { type GestureResponderEvent, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { COLOR_PRESETS, hexToHsl, hslToHex, isHex } from '@/color';
import { radius, space, useTheme } from '@/theme';

const L_MIN = 15; // evita negros y blancos puros, que no se distinguen del fondo
const L_MAX = 85;
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

type BarProps = { label: string; stops: string[]; value: number; max: number; onChange: (v: number) => void };

// Barra deslizable: se arrastra con el dedo. Los hijos ignoran el toque (pointerEvents="none")
// para que `locationX` sea siempre relativo a la barra completa.
function Bar({ label, stops, value, max, onChange }: BarProps) {
  const [width, setWidth] = useState(0);
  const touch = (e: GestureResponderEvent) =>
    width > 0 && onChange(Math.round(clamp(e.nativeEvent.locationX / width, 0, 1) * max));
  const step = max / 20;

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={touch}
      onResponderMove={touch}
      onResponderTerminationRequest={() => false}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onChange(Math.round(clamp(value + (e.nativeEvent.actionName === 'increment' ? step : -step), 0, max)))
      }
      style={styles.bar}>
      <View pointerEvents="none" style={styles.stops}>
        {stops.map((color, i) => (
          <View key={i} style={{ flex: 1, backgroundColor: color }} />
        ))}
      </View>
      <View pointerEvents="none" style={[styles.thumb, { left: (value / max) * width - 14 }]} />
    </View>
  );
}

const HUE_STOPS = Array.from({ length: 37 }, (_, i) => `hsl(${i * 10}, 100%, 50%)`);

type PickerProps = {
  value: string;
  onChange: (hex: string) => void;
  // Avisan cuando el campo del código hex gana o pierde el foco (la pantalla ajusta el scroll por el teclado).
  onInputFocus?: () => void;
  onInputBlur?: () => void;
};

export function ColorPicker({ value, onChange, onInputFocus, onInputBlur }: PickerProps) {
  const c = useTheme();
  const isPreset = COLOR_PRESETS.includes(value);
  const [open, setOpen] = useState(!isPreset);
  const [draft, setDraft] = useState<string | null>(null); // texto mientras se escribe el hex

  const hsl = hexToHsl(value);
  const l = clamp(hsl.l, L_MIN, L_MAX);
  // Un gris no tiene tono: al mover las barras le damos algo de saturación para que se note.
  const s = hsl.s < 25 ? 70 : hsl.s;
  const lightStops = Array.from({ length: 15 }, (_, i) => `hsl(${hsl.h}, ${s}%, ${L_MIN + (i * (L_MAX - L_MIN)) / 14}%)`);

  const onHex = (t: string) => {
    const text = ('#' + t.replace(/[^0-9a-fA-F]/g, '')).slice(0, 7).toUpperCase();
    setDraft(text);
    if (isHex(text)) onChange(text);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.swatches}>
        {COLOR_PRESETS.map((col) => (
          <Pressable
            key={col}
            onPress={() => onChange(col)}
            accessibilityRole="button"
            hitSlop={4}
            accessibilityLabel={`Color ${col}`}
            accessibilityState={{ selected: col === value }}
            style={[styles.swatch, { backgroundColor: col, borderColor: col === value ? c.text : 'transparent' }]}
          />
        ))}
        <Pressable
          onPress={() => setOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityLabel="Color personalizado"
          accessibilityState={{ selected: !isPreset, expanded: open }}
          style={[
            styles.swatch,
            styles.custom,
            { backgroundColor: isPreset ? c.surface : value, borderColor: isPreset ? c.border : c.text },
          ]}>
          {isPreset && <Ionicons name="color-palette-outline" size={18} color={c.textMuted} />}
        </Pressable>
      </View>

      {open && (
        <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Bar
            label="Tono"
            stops={HUE_STOPS}
            value={hsl.h}
            max={360}
            onChange={(h) => onChange(hslToHex({ h, s, l }))}
          />
          <Bar
            label="Luminosidad"
            stops={lightStops}
            value={l - L_MIN}
            max={L_MAX - L_MIN}
            onChange={(v) => onChange(hslToHex({ h: hsl.h, s, l: L_MIN + v }))}
          />
          <View style={styles.hexRow}>
            <View style={[styles.preview, { backgroundColor: value }]} />
            <TextInput
              value={draft ?? value}
              onChangeText={onHex}
              onFocus={onInputFocus}
              onBlur={() => {
                setDraft(null);
                onInputBlur?.();
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={7}
              accessibilityLabel="Código de color hexadecimal"
              style={[styles.hex, { color: c.text, borderColor: c.border }]}
            />
            <Text style={{ color: c.textMuted, fontSize: 12, flex: 1 }}>Arrastra las barras o escribe un código.</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  // Una sola línea: los 9 círculos se reparten el ancho disponible y se quedan cuadrados (aspectRatio).
  swatches: { flexDirection: 'row', gap: 6 },
  swatch: { flex: 1, aspectRatio: 1, maxWidth: 44, borderRadius: 999, borderWidth: 2 },
  custom: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed' },
  panel: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, gap: space.md },
  bar: { height: 28, justifyContent: 'center' },
  stops: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden' },
  thumb: {
    position: 'absolute',
    top: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#00000040',
  },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  preview: { width: 36, height: 36, borderRadius: 18 },
  hex: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 8, fontSize: 15, minWidth: 100 },
});
