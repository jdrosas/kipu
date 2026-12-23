import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { applicable, backspace, clear, evaluate, hasOperator, pressDigit, pressOperator } from '@/calc';
import { PressableScale } from '@/components/PressableScale';
import { formatCOP, formatNumber } from '@/format';
import { radius, space, typography, useTheme } from '@/theme';

type Props = { initial: number; onDone: (amount: number) => void };

type Tone = 'num' | 'fn' | 'op' | 'done';

const DIGIT_NAMES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];

// Tecla: alto fijo de 56 px (con ≥ 48 de ancho por el reparto en columnas), con la misma pulsación de los botones.
function Key({
  tone,
  label,
  a11y,
  flex = 1,
  disabled,
  onPress,
  children,
}: {
  tone: Tone;
  label: string;
  a11y: string;
  flex?: number;
  disabled?: boolean;
  onPress: () => void;
  children?: ReactNode; // contenido propio (ícono) en vez del texto
}) {
  const c = useTheme();
  const bg = { num: c.background, fn: c.border, op: c.primarySoft, done: c.primary }[tone];
  const fg = { num: c.text, fn: c.text, op: c.primary, done: c.onPrimary }[tone];
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.key, { flex, backgroundColor: bg }, disabled && styles.disabled]}>
      {children ?? (
        <Text maxFontSizeMultiplier={1.2} style={[styles.keyText, { color: fg }]}>
          {label}
        </Text>
      )}
    </PressableScale>
  );
}

// Hoja de la calculadora: pantalla (expresión + resultado en vivo) y teclado. Solo enteros (pesos COP): una división
// con fracción se evalúa en coma flotante y se redondea al final. «Listo» devuelve el monto entero.
export function CalculatorSheet({ initial, onDone }: Props) {
  const c = useTheme();
  const [expr, setExpr] = useState(initial > 0 ? String(initial) : '');

  const result = evaluate(expr);
  const amount = applicable(result);
  const shown = expr.replace(/\d+/g, (n) => formatNumber(Number(n))); // 1250+300 -> 1.250+300
  const status =
    result.kind === 'error' ? result.message : result.kind === 'ok' && amount === null ? 'El monto debe ser mayor que 0' : '';

  const digit = (d: string) => () => setExpr((e) => pressDigit(e, d));
  const op = (o: string) => () => setExpr((e) => pressOperator(e, o));
  const dk = (d: string) => <Key key={d} tone="num" label={d} a11y={DIGIT_NAMES[Number(d)]} onPress={digit(d)} />;

  return (
    <View accessibilityViewIsModal style={styles.root}>
      <View style={styles.display}>
        <Text
          numberOfLines={1}
          ellipsizeMode="head"
          importantForAccessibility="no"
          style={[typography.caption, styles.expr, { color: c.textMuted }]}>
          {hasOperator(expr) ? shown : ' '}
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          accessibilityLabel={result.kind === 'ok' ? `Resultado, ${formatNumber(result.value)} pesos` : 'Resultado, sin valor'}
          style={[styles.value, { color: result.kind === 'ok' ? c.text : c.textMuted }]}>
          {result.kind === 'ok' ? formatCOP(result.value) : result.kind === 'error' ? '—' : formatCOP(0)}
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={[typography.caption, styles.status, { color: result.kind === 'error' ? c.expense : c.textMuted }]}>
          {status}
        </Text>
      </View>

      <View style={styles.pad}>
        <View style={styles.cols}>
          <View style={styles.row}>
            <Key tone="fn" flex={2} label="C" a11y="limpiar" onPress={() => setExpr(clear())} />
            <Key tone="fn" label="⌫" a11y="borrar" onPress={() => setExpr(backspace)}>
              <Ionicons name="backspace-outline" size={24} color={c.text} />
            </Key>
          </View>
          <View style={styles.row}>{['7', '8', '9'].map(dk)}</View>
          <View style={styles.row}>{['4', '5', '6'].map(dk)}</View>
          <View style={styles.row}>{['1', '2', '3'].map(dk)}</View>
          <View style={styles.row}>
            <Key tone="num" label="000" a11y="mil" onPress={digit('000')} />
            <Key tone="num" flex={2} label="0" a11y="cero" onPress={digit('0')} />
          </View>
        </View>
        <View style={styles.ops}>
          <Key tone="op" flex={0} label="÷" a11y="dividir" onPress={op('÷')} />
          <Key tone="op" flex={0} label="×" a11y="multiplicar" onPress={op('×')} />
          <Key tone="op" flex={0} label="−" a11y="restar" onPress={op('−')} />
          <Key tone="op" flex={0} label="+" a11y="sumar" onPress={op('+')} />
          <Key tone="done" flex={0} label="Listo" a11y="Listo" disabled={amount === null} onPress={() => amount !== null && onDone(amount)} />
        </View>
      </View>
    </View>
  );
}

const GAP = space.sm;

const styles = StyleSheet.create({
  root: { gap: space.md },
  display: { gap: 2, paddingHorizontal: space.xs },
  expr: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  value: { fontSize: 40, fontWeight: '800', textAlign: 'right', fontVariant: ['tabular-nums'] },
  status: { textAlign: 'right', minHeight: 18 },
  pad: { flexDirection: 'row', gap: GAP },
  cols: { flex: 3, gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  ops: { flex: 1, gap: GAP }, // sus teclas llevan flex={0}: en columna, flex:1 ignoraría el alto fijo
  key: { height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 22, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
