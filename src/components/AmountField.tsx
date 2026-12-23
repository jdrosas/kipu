import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from 'react-native';

import { Field } from '@/components/Field';
import { pickAmount } from '@/dialogs';
import { formatNumber } from '@/format';
import { typography, useTheme } from '@/theme';

type Props = {
  amount: number; // pesos enteros; 0 = vacío
  color: string; // según el tipo de movimiento
  error?: string | null;
  index?: number;
  label?: string; // por defecto «Monto»
  onChange: (amount: number) => void;
};

// Campo de monto de solo lectura: al tocarlo abre la calculadora (hoja inferior) y devuelve el monto entero.
export function AmountField({ amount, color, error, index, label = 'Monto', onChange }: Props) {
  const c = useTheme();
  const open = async () => {
    const picked = await pickAmount(amount); // null = canceló: el monto no cambia
    if (picked !== null) onChange(picked);
  };
  return (
    <Field
      index={index}
      amount
      label={label}
      color={color}
      left={<Text style={[typography.heading, { color }]}>$</Text>}
      right={<Ionicons name="calculator-outline" size={24} color={c.textMuted} />}
      value={amount > 0 ? formatNumber(amount) : ''}
      placeholder="0"
      onPress={open}
      accessibilityLabel={`${label}, ${amount > 0 ? `${formatNumber(amount)} pesos` : 'sin valor'}, abrir calculadora`}
      error={error}
    />
  );
}
