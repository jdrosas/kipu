import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { useAccounts } from '@/accounts';
import { useCategories } from '@/categories';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { formatDate, formatNumber, fromISODate, toISODate, todayISO } from '@/format';
import type { IconName } from '@/icons';
import { FREQUENCIES, NOTIFY_OPTIONS, type Frequency } from '@/recurrence';
import { requestNotificationPermission, syncNotifications } from '@/reminders';
import { deleteSchedule, getSchedule, saveSchedule } from '@/schedules';
import { radius, space, useTheme } from '@/theme';
import { useKeyboardScroll } from '@/useKeyboardScroll';

const tomorrowISO = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toISODate(d);
};

export default function Habitual() {
  const c = useTheme();
  const db = useSQLiteContext();
  const { ref: scrollRef, bottomSpace } = useKeyboardScroll();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const scheduleId = id ? Number(id) : undefined;

  const accountsData = useAccounts();
  const categories = useCategories() ?? [];

  const [isReminder, setIsReminder] = useState(false); // recordatorio = sin monto
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [digits, setDigits] = useState('');
  const [accountId, setAccountId] = useState<number | null>(null); // null = aún no eligió: se usa la primera cuenta
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [date, setDate] = useState(todayISO);
  const [daysBefore, setDaysBefore] = useState(1);
  const [active, setActive] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!scheduleId) return;
    getSchedule(db, scheduleId).then((s) => {
      if (!s) return router.back();
      setIsReminder(s.amount === null);
      setTitle(s.title);
      setKind(s.kind);
      setDigits(s.amount === null ? '' : String(s.amount));
      setAccountId(s.account_id);
      setCategoryId(s.category_id);
      setFrequency(s.frequency);
      setDate(s.next_date);
      setDaysBefore(s.notify_days_before);
      setActive(s.active === 1);
    });
  }, [db, scheduleId]);

  const accounts = (accountsData ?? []).filter((a) => a.archived === 0 || a.id === accountId);
  const fromId = accountId ?? accounts[0]?.id ?? null;
  const amount = digits === '' ? 0 : Number(digits);

  const errors = {
    title: title.trim() === '' ? 'Escribe un nombre.' : null,
    amount: !isReminder && amount <= 0 ? 'Escribe un monto mayor a 0.' : null,
    account: !isReminder && fromId === null ? 'Elige una cuenta.' : null,
  };
  const hasErrors = !!(errors.title || errors.amount || errors.account);
  const err = (msg: string | null) => submitted && msg && <Text style={{ color: c.expense }}>{msg}</Text>;

  const changeKind = (k: 'expense' | 'income') => {
    setKind(k);
    setCategoryId(null); // las categorías de gasto y de ingreso son distintas
  };
  const onAmountChange = (t: string) => setDigits(t.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12));
  // ponytail: solo Android por ahora (igual que en el formulario de movimientos)
  const pickDate = () =>
    DateTimePickerAndroid.open({ value: fromISODate(date), mode: 'date', onValueChange: (_e, d) => setDate(toISODate(d)) });

  async function save() {
    setSubmitted(true);
    if (hasErrors) return;
    try {
      await saveSchedule(
        db,
        {
          title: title.trim(),
          kind,
          amount: isReminder ? null : amount,
          account_id: isReminder ? null : fromId,
          category_id: isReminder ? null : categoryId,
          frequency,
          next_date: date,
          notify_days_before: daysBefore,
          active: active ? 1 : 0,
        },
        scheduleId,
      );
      // Lo guardado ya está a salvo; los avisos son un extra: si no hay permiso, se avisa pero no se pierde nada.
      const allowed = active ? (await requestNotificationPermission()).granted : true;
      await syncNotifications(db);
      if (!allowed) {
        Alert.alert(
          'Avisos desactivados',
          'Se guardó, pero Kipu no tiene permiso para enviarte notificaciones. Seguirás viendo lo vencido en «Pendientes» de Inicio. Puedes activarlas en los ajustes del teléfono.',
        );
      }
      router.back();
    } catch {
      Alert.alert('No se pudo guardar', 'Intenta de nuevo.');
    }
  }

  function remove() {
    if (!scheduleId) return;
    Alert.alert(`¿Eliminar «${title}»?`, 'Dejará de avisarte. Los movimientos ya registrados no se borran.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSchedule(db, scheduleId);
            await syncNotifications(db);
            router.back();
          } catch {
            Alert.alert('No se pudo eliminar', 'Intenta de nuevo.');
          }
        },
      },
    ]);
  }

  const amountColor = kind === 'expense' ? c.expense : c.income;
  const isCustomDate = date !== todayISO() && date !== tomorrowISO();

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
      keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: scheduleId ? 'Editar' : 'Nuevo pago o recordatorio' }} />

      <View style={styles.chips}>
        <Chip label="Pago habitual" icon="repeat-outline" selected={!isReminder} onPress={() => setIsReminder(false)} />
        <Chip label="Recordatorio" icon="notifications-outline" selected={isReminder} onPress={() => setIsReminder(true)} />
      </View>
      <Text style={{ color: c.textMuted, fontSize: 13 }}>
        {isReminder
          ? 'Solo te avisa en la fecha (por ejemplo, una declaración o una cita). No registra ningún movimiento.'
          : 'Te avisa y deja el movimiento listo para registrarlo con un toque (puedes ajustar el monto).'}
      </Text>

      <Text style={[styles.label, { color: c.textMuted }]}>Nombre</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder={isReminder ? 'Ej: Declaración de renta' : 'Ej: Arriendo, Netflix…'}
        placeholderTextColor={c.textMuted}
        maxLength={40}
        accessibilityLabel="Nombre"
        style={[styles.field, styles.input, { backgroundColor: c.surface, borderColor: c.border, color: c.text }]}
      />
      {err(errors.title)}

      {!isReminder && (
        <>
          <View style={styles.chips}>
            <Chip label="Gasto" selected={kind === 'expense'} onPress={() => changeKind('expense')} />
            <Chip label="Ingreso" selected={kind === 'income'} onPress={() => changeKind('income')} />
          </View>

          <Text style={[styles.label, { color: c.textMuted }]}>Monto</Text>
          <View style={[styles.field, styles.amountRow, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={{ color: amountColor, fontSize: 20, fontWeight: '700' }}>$</Text>
            <TextInput
              value={digits === '' ? '' : formatNumber(amount)}
              onChangeText={onAmountChange}
              placeholder="0"
              placeholderTextColor={c.textMuted}
              keyboardType="numeric"
              accessibilityLabel="Monto en pesos"
              style={[styles.amountInput, { color: amountColor }]}
            />
          </View>
          {err(errors.amount)}

          <Text style={[styles.label, { color: c.textMuted }]}>Cuenta</Text>
          {accountsData && accounts.length === 0 ? (
            <Text style={{ color: c.textMuted }}>Primero crea una cuenta en Ajustes → Cuentas.</Text>
          ) : (
            <View style={styles.chips}>
              {accounts.map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  icon={a.icon as IconName}
                  color={a.color}
                  selected={a.id === fromId}
                  onPress={() => setAccountId(a.id)}
                />
              ))}
            </View>
          )}
          {err(errors.account)}

          <Text style={[styles.label, { color: c.textMuted }]}>Categoría (opcional)</Text>
          <View style={styles.chips}>
            {categories
              .filter((k) => k.kind === kind)
              .map((k) => (
                <Chip
                  key={k.id}
                  label={k.name}
                  icon={k.icon as IconName}
                  color={k.color}
                  selected={k.id === categoryId}
                  onPress={() => setCategoryId(k.id === categoryId ? null : k.id)}
                />
              ))}
          </View>
        </>
      )}

      <Text style={[styles.label, { color: c.textMuted }]}>Se repite</Text>
      <View style={styles.chips}>
        {FREQUENCIES.map((f) => (
          <Chip key={f.value} label={f.label} selected={frequency === f.value} onPress={() => setFrequency(f.value)} />
        ))}
      </View>

      <Text style={[styles.label, { color: c.textMuted }]}>{frequency === 'once' ? 'Fecha' : 'Próxima fecha'}</Text>
      <View style={styles.chips}>
        <Chip label="Hoy" selected={date === todayISO()} onPress={() => setDate(todayISO())} />
        <Chip label="Mañana" selected={date === tomorrowISO()} onPress={() => setDate(tomorrowISO())} />
        <Chip label={isCustomDate ? formatDate(date) : 'Otra fecha'} icon="calendar-outline" selected={isCustomDate} onPress={pickDate} />
      </View>

      <Text style={[styles.label, { color: c.textMuted }]}>Avisarme</Text>
      <View style={styles.chips}>
        {NOTIFY_OPTIONS.map((o) => (
          <Chip key={o.value} label={o.label} selected={daysBefore === o.value} onPress={() => setDaysBefore(o.value)} />
        ))}
      </View>

      {scheduleId && (
        <View style={[styles.field, styles.switchRow, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: '600' }}>Activo</Text>
            <Text style={{ color: c.textMuted, fontSize: 13 }}>Si lo pausas, no avisa ni aparece en Pendientes.</Text>
          </View>
          <Switch value={active} onValueChange={setActive} accessibilityLabel="Activo" />
        </View>
      )}

      <View style={styles.actions}>
        <Button label={scheduleId ? 'Guardar cambios' : 'Guardar'} onPress={save} />
        {scheduleId && <Button label="Eliminar" onPress={remove} variant="danger" />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.md, gap: space.sm },
  label: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  field: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md },
  input: { paddingVertical: 12, fontSize: 16 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  amountInput: { flex: 1, paddingVertical: 12, fontSize: 28, fontWeight: '800' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, marginTop: space.sm },
  actions: { gap: space.sm, marginTop: space.md },
});
