import { StyleSheet, Text, View } from 'react-native';

import { CalculatorSheet } from '@/components/CalculatorSheet';
import { DatePickerCard } from '@/components/DatePicker';
import { DialogButton, DialogShell, type Close } from '@/components/DialogShell';
import { useDialog, type AlertButton, type DialogItem } from '@/dialogs';
import { useLock } from '@/lock';
import { space, typography, useTheme } from '@/theme';

type AlertItem = Extract<DialogItem, { kind: 'alert' }>;

function AlertCard({ item, close }: { item: AlertItem; close: Close }) {
  const c = useTheme();
  const { buttons } = item;
  // Con 3 o más botones, o textos largos, van apilados (a todo el ancho) para que no se corten.
  const stacked = buttons.length > 2 || buttons.reduce((n, b) => n + b.text.length, 0) > 28;
  const color = (b: AlertButton) => (b.style === 'destructive' ? c.expense : b.style === 'cancel' ? c.textMuted : c.primary);

  return (
    <View accessibilityRole="alert" accessibilityViewIsModal style={styles.alert}>
      <Text style={[typography.heading, { color: c.text }]}>{item.title}</Text>
      {!!item.message && <Text style={[typography.body, { color: c.textMuted }]}>{item.message}</Text>}
      <View style={stacked ? styles.stacked : styles.row}>
        {buttons.map((b, i) => (
          <DialogButton key={i} label={b.text} color={color(b)} bold={b.style !== 'cancel'} onPress={() => close(b.onPress)} />
        ))}
      </View>
    </View>
  );
}

// Host único (montado una vez en la raíz): muestra el primer diálogo de la cola. `key` por id: cada diálogo
// arranca con su propia animación de entrada, también cuando hay varios seguidos.
export function DialogHost() {
  const item = useDialog();
  const { locked } = useLock();
  // Bloqueada la app, el diálogo se oculta (sigue en la cola) y reaparece al desbloquear: no queda accesible ni encima del bloqueo.
  if (!item || locked) return null;

  if (item.kind === 'alert') {
    // Botón atrás = pulsar «cancelar» si existe; si no, solo cierra.
    const cancel = item.buttons.find((b) => b.style === 'cancel');
    return (
      <DialogShell key={item.id} onBack={(close) => close(cancel?.onPress)}>
        {(close) => <AlertCard item={item} close={close} />}
      </DialogShell>
    );
  }

  // Calendarios: atrás / tocar el fondo / Cancelar = null.
  if (item.kind === 'date') {
    return (
      <DialogShell key={item.id} wide onBack={(close) => close(() => item.resolve(null))}>
        {(close) => (
          <DatePickerCard
            mode="single"
            initial={item.initial}
            onDone={(v) => close(() => item.resolve(v))}
            onCancel={() => close(() => item.resolve(null))}
          />
        )}
      </DialogShell>
    );
  }
  // Calculadora de monto: hoja inferior; atrás / tocar fuera = null (el monto no cambia).
  if (item.kind === 'amount') {
    return (
      <DialogShell key={item.id} bottom onBack={(close) => close(() => item.resolve(null))}>
        {(close) => <CalculatorSheet initial={item.initial} onDone={(v) => close(() => item.resolve(v))} />}
      </DialogShell>
    );
  }
  return (
    <DialogShell key={item.id} wide onBack={(close) => close(() => item.resolve(null))}>
      {(close) => (
        <DatePickerCard
          mode="range"
          initial={item.initial}
          onDone={(v) => close(() => item.resolve(v))}
          onCancel={() => close(() => item.resolve(null))}
        />
      )}
    </DialogShell>
  );
}

const styles = StyleSheet.create({
  alert: { gap: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm, marginTop: space.md },
  stacked: { alignItems: 'stretch', gap: space.xs, marginTop: space.md },
});
