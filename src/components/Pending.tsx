import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { onColor } from '@/color';
import { showAlert } from '@/dialogs';
import { formatCOP, formatDate, todayISO } from '@/format';
import { syncNotifications } from '@/reminders';
import { advanceSchedule, type DueSchedule } from '@/schedules';
import { radius, space, useTheme } from '@/theme';

type Props = { items: DueSchedule[]; onChanged: () => void };

// Pagos y recordatorios que ya vencieron. «Registrar» abre el formulario de movimiento con todo prellenado
// (ahí se puede ajustar el monto) y el pago avanza al guardar; «Omitir» lo pasa a su siguiente fecha sin registrar nada.
export function Pending({ items, onChanged }: Props) {
  const c = useTheme();
  const db = useSQLiteContext();

  async function advance(id: number) {
    try {
      await advanceSchedule(db, id);
      await syncNotifications(db);
      onChanged();
    } catch {
      showAlert('No se pudo actualizar', 'Intenta de nuevo.');
    }
  }

  function skip(s: DueSchedule) {
    showAlert(`¿Omitir «${s.title}»?`, 'No se registrará ningún movimiento y pasará a su siguiente fecha.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Omitir', style: 'destructive', onPress: () => advance(s.id) },
    ]);
  }

  return (
    <View style={styles.list}>
      {items.map((s) => {
        const isReminder = s.amount === null;
        const color = isReminder ? c.primary : s.kind === 'expense' ? c.expense : c.income;
        const on = onColor(color); // texto de los botones rellenos: blanco o casi negro según contraste
        const when =s.next_date === todayISO() ? 'Vence hoy' : `Venció el ${formatDate(s.next_date)}`;
        return (
          <View key={s.id} style={[styles.card, { backgroundColor: c.surface, borderColor: color }]}>
            <View style={styles.top}>
              <Ionicons name={isReminder ? 'notifications-outline' : 'repeat-outline'} size={22} color={color} />
              <View style={styles.text}>
                <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>{s.title}</Text>
                <Text style={{ color: c.textMuted, fontSize: 13 }}>
                  {when}
                  {s.account_name ? ` · ${s.account_name}` : ''}
                </Text>
              </View>
              {s.amount !== null && <Text style={{ color, fontWeight: '800', fontSize: 16 }}>{formatCOP(s.amount)}</Text>}
            </View>
            <View style={styles.actions}>
              {isReminder ? (
                <Pressable onPress={() => advance(s.id)} accessibilityRole="button" style={[styles.btn, { backgroundColor: color }]}>
                  <Text style={[styles.btnText, { color: on }]}>Listo</Text>
                </Pressable>
              ) : (
                <>
                  <Pressable
                    onPress={() => router.push({ pathname: '/movimiento', params: { schedule: s.id } })}
                    accessibilityRole="button"
                    style={[styles.btn, { backgroundColor: color }]}>
                    <Text style={[styles.btnText, { color: on }]}>Registrar</Text>
                  </Pressable>
                  <Pressable onPress={() => skip(s)} accessibilityRole="button" style={[styles.btn, { borderWidth: 1, borderColor: c.border }]}>
                    <Text style={[styles.btnText, { color: c.textMuted }]}>Omitir</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  card: { borderRadius: radius.md, borderWidth: 1, borderLeftWidth: 4, padding: space.md, gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: space.sm },
  btn: { flex: 1, paddingVertical: 10, borderRadius: radius.md, alignItems: 'center' },
  btnText: { fontWeight: '700' },
});
