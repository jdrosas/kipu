import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListScreen } from '@/components/ListScreen';
import { showAlert } from '@/dialogs';
import { dayLabel, formatCOP } from '@/format';
import { frequencyLabel } from '@/recurrence';
import { sendTestNotification } from '@/reminders';
import { getSchedules, type Schedule } from '@/schedules';
import { radius, space, useTheme } from '@/theme';
import { useFocusQuery } from '@/useFocusQuery';

function Row({ s }: { s: Schedule }) {
  const c = useTheme();
  const isReminder = s.amount === null;
  const color = isReminder ? c.primary : s.kind === 'expense' ? c.expense : c.income;
  const next = s.frequency === 'once' && !s.active ? 'Cumplido' : dayLabel(s.next_date);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/habitual', params: { id: s.id } })}
      accessibilityRole="button"
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border, opacity: s.active ? 1 : 0.6 }]}>
      <View style={[styles.icon, { backgroundColor: color + '22' }]}>
        <Ionicons name={isReminder ? 'notifications-outline' : 'repeat-outline'} size={20} color={color} />
      </View>
      <View style={styles.text}>
        <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>{s.title}</Text>
        <Text style={{ color: c.textMuted, fontSize: 13 }}>
          {frequencyLabel(s.frequency)} · {s.active ? `próximo: ${next}` : next === 'Cumplido' ? next : 'en pausa'}
        </Text>
      </View>
      {s.amount !== null && <Text style={{ color, fontWeight: '700' }}>{formatCOP(s.amount)}</Text>}
    </Pressable>
  );
}

export default function Habituales() {
  const c = useTheme();
  const schedules = useFocusQuery(getSchedules) ?? [];
  const active = schedules.filter((s) => s.active === 1);
  const inactive = schedules.filter((s) => s.active === 0);

  async function test() {
    try {
      const r = await sendTestNotification();
      showAlert(
        r.granted ? 'Aviso de prueba' : 'Avisos desactivados',
        r.granted
          ? 'En unos 5 segundos debe llegarte una notificación. Si no llega, revisa que las notificaciones de esta app estén activas en los ajustes del teléfono.'
          : `No hay permiso para enviarte notificaciones. Actívalo en los ajustes del teléfono (Aplicaciones → Expo Go, o Kipu si ya la instalaste → Notificaciones).\n\nDetalle: ${r.detail}`,
      );
    } catch (e) {
      showAlert('No se pudo enviar el aviso', `Detalle: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return (
    <ListScreen actionLabel="Nuevo pago o recordatorio" onAction={() => router.push('/habitual')}>
      <Text style={{ color: c.textMuted }}>
        Pagos que se repiten (arriendo, suscripciones…) y recordatorios. Kipu te avisa a las 9:00 y los verás como
        «Pendientes» en Inicio para registrarlos con un toque.
      </Text>

      {schedules.length === 0 && (
        <Text style={{ color: c.textMuted, textAlign: 'center', marginTop: space.lg }}>
          Aún no tienes ninguno. Crea el primero con el botón de abajo.
        </Text>
      )}
      {active.map((s) => (
        <Row key={s.id} s={s} />
      ))}

      {inactive.length > 0 && (
        <>
          <Text style={[styles.group, { color: c.textMuted }]}>En pausa o cumplidos</Text>
          {inactive.map((s) => (
            <Row key={s.id} s={s} />
          ))}
        </>
      )}

      <View style={{ marginTop: space.md }}>
        <Button label="Enviarme un aviso de prueba" variant="outline" onPress={test} />
      </View>
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '600' },
  group: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: space.md },
});
