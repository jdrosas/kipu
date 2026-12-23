import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { useAccounts } from '@/accounts';
import { useCategories } from '@/categories';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Field, FormGroup } from '@/components/Field';
import { ListScreen } from '@/components/ListScreen';
import { pickDate, showAlert } from '@/dialogs';
import { formatDate, formatNumber, toISODate, todayISO } from '@/format';
import type { IconName } from '@/icons';
import { FREQUENCIES, NOTIFY_OPTIONS, type Frequency } from '@/recurrence';
import { requestNotificationPermission, syncNotifications } from '@/reminders';
import { deleteSchedule, getSchedule, saveSchedule } from '@/schedules';
import { space, typography, useTheme } from '@/theme';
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

  const changeKind = (k: 'expense' | 'income') => {
    setKind(k);
    setCategoryId(null); // las categorías de gasto y de ingreso son distintas
  };
  const onAmountChange = (t: string) => setDigits(t.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12));
  const openCalendar = async () => {
    const picked = await pickDate(date); // calendario propio; null = canceló
    if (picked) setDate(picked);
  };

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
        showAlert(
          'Avisos desactivados',
          'Se guardó, pero Kipu no tiene permiso para enviarte notificaciones. Seguirás viendo lo vencido en «Pendientes» de Inicio. Puedes activarlas en los ajustes del teléfono.',
        );
      }
      router.back();
    } catch {
      showAlert('No se pudo guardar', 'Intenta de nuevo.');
    }
  }

  function remove() {
    if (!scheduleId) return;
    showAlert(`¿Eliminar «${title}»?`, 'Dejará de avisarte. Los movimientos ya registrados no se borran.', [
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
            showAlert('No se pudo eliminar', 'Intenta de nuevo.');
          }
        },
      },
    ]);
  }

  const amountColor = kind === 'expense' ? c.expense : c.income;
  const isCustomDate = date !== todayISO() && date !== tomorrowISO();

  return (
    <ListScreen
      scrollRef={scrollRef}
      bottomSpace={bottomSpace}
      actionLabel={scheduleId ? 'Guardar cambios' : 'Guardar'}
      onAction={save}>
      <Stack.Screen options={{ title: scheduleId ? 'Editar' : 'Nuevo pago o recordatorio' }} />

      <FormGroup index={0} label="¿Qué quieres crear?">
        <View style={styles.pair}>
          <Chip fit label="Pago habitual" icon="repeat-outline" selected={!isReminder} onPress={() => setIsReminder(false)} />
          <Chip fit label="Recordatorio" icon="notifications-outline" selected={isReminder} onPress={() => setIsReminder(true)} />
        </View>
        <Text style={[typography.caption, { color: c.textMuted }]}>
          {isReminder
            ? 'Solo te avisa en la fecha (por ejemplo, una declaración o una cita). No registra ningún movimiento.'
            : 'Te avisa y deja el movimiento listo para registrarlo con un toque (puedes ajustar el monto).'}
        </Text>
      </FormGroup>

      <Field
        index={1}
        label="Nombre"
        value={title}
        onChangeText={setTitle}
        placeholder={isReminder ? 'Ej: Declaración de renta' : 'Ej: Arriendo, Netflix…'}
        maxLength={40}
        accessibilityLabel="Nombre"
        error={submitted ? errors.title : null}
      />

      {!isReminder && (
        <>
          <FormGroup index={2} label="Tipo de movimiento">
            <View style={styles.pair}>
              <Chip fit label="Gasto" color={c.expense} selected={kind === 'expense'} onPress={() => changeKind('expense')} />
              <Chip fit label="Ingreso" color={c.income} selected={kind === 'income'} onPress={() => changeKind('income')} />
            </View>
          </FormGroup>

          <Field
            index={3}
            amount
            label="Monto"
            color={amountColor}
            left={<Text style={[typography.heading, { color: amountColor }]}>$</Text>}
            value={digits === '' ? '' : formatNumber(amount)}
            onChangeText={onAmountChange}
            placeholder="0"
            keyboardType="numeric"
            accessibilityLabel="Monto en pesos"
            error={submitted ? errors.amount : null}
          />

          <FormGroup row={!(accountsData && accounts.length === 0)} index={4} label="Cuenta" error={submitted ? errors.account : null}>
            {accountsData && accounts.length === 0 ? (
              <Text style={{ color: c.textMuted }}>Primero crea una cuenta en Ajustes → Cuentas.</Text>
            ) : (
              accounts.map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  icon={a.icon as IconName}
                  color={a.color}
                  selected={a.id === fromId}
                  onPress={() => setAccountId(a.id)}
                />
              ))
            )}
          </FormGroup>

          <FormGroup row index={5} label="Categoría (opcional)">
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
          </FormGroup>
        </>
      )}

      <FormGroup row index={6} label="Se repite">
        {FREQUENCIES.map((f) => (
          <Chip key={f.value} label={f.label} selected={frequency === f.value} onPress={() => setFrequency(f.value)} />
        ))}
      </FormGroup>

      <FormGroup row label={frequency === 'once' ? 'Fecha' : 'Próxima fecha'}>
        <Chip label="Hoy" selected={date === todayISO()} onPress={() => setDate(todayISO())} />
        <Chip label="Mañana" selected={date === tomorrowISO()} onPress={() => setDate(tomorrowISO())} />
        <Chip label={isCustomDate ? formatDate(date) : 'Otra fecha'} icon="calendar-outline" selected={isCustomDate} onPress={openCalendar} />
      </FormGroup>

      <FormGroup row label="Avisarme">
        {NOTIFY_OPTIONS.map((o) => (
          <Chip key={o.value} label={o.label} selected={daysBefore === o.value} onPress={() => setDaysBefore(o.value)} />
        ))}
      </FormGroup>

      {scheduleId && (
        <Card style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={[typography.body, { color: c.text, fontWeight: '600' }]}>Activo</Text>
            <Text style={[typography.caption, { color: c.textMuted }]}>Si lo pausas, no avisa ni aparece en Pendientes.</Text>
          </View>
          <Switch value={active} onValueChange={setActive} accessibilityLabel="Activo" />
        </Card>
      )}

      {scheduleId && <Button label="Eliminar" onPress={remove} variant="danger" />}
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  switchText: { flex: 1, gap: 2 },
});
