import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useAccounts } from '@/accounts';
import { useCategories } from '@/categories';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { formatDate, formatNumber, fromISODate, toISODate, todayISO, yesterdayISO } from '@/format';
import type { IconName } from '@/icons';
import { syncNotifications } from '@/reminders';
import { getSchedule } from '@/schedules';
import { useTags } from '@/tags';
import { radius, space, useTheme } from '@/theme';
import { deleteTransaction, getTransactionForm, saveTransaction, type TxKind } from '@/transactions';
import { useKeyboardScroll } from '@/useKeyboardScroll';

const KINDS: { id: TxKind; label: string }[] = [
  { id: 'expense', label: 'Gasto' },
  { id: 'income', label: 'Ingreso' },
  { id: 'transfer', label: 'Transferencia' },
];

export default function Movimiento() {
  const c = useTheme();
  const db = useSQLiteContext();
  const { ref: scrollRef, bottomSpace, onInputFocus, onInputBlur } = useKeyboardScroll();
  const { id, schedule } = useLocalSearchParams<{ id?: string; schedule?: string }>();
  const txId = id ? Number(id) : undefined;
  // Si se llega desde «Pendientes», el formulario nace prellenado con el pago habitual y, al guardar, ese pago avanza.
  const scheduleId = !txId && schedule ? Number(schedule) : undefined;

  const accountsData = useAccounts();
  const categories = useCategories() ?? [];
  const tags = useTags() ?? [];

  const [kind, setKind] = useState<TxKind>('expense');
  const [digits, setDigits] = useState(''); // monto: solo dígitos, el formato con puntos se aplica al mostrarlo
  const [accountId, setAccountId] = useState<number | null>(null); // null = aún no eligió: se usa la primera cuenta
  const [toAccountId, setToAccountId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [date, setDate] = useState(todayISO);
  const [note, setNote] = useState('');
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);

  // Al editar, carga el movimiento existente en el formulario.
  useEffect(() => {
    if (!txId) return;
    getTransactionForm(db, txId).then((f) => {
      if (!f) return router.back();
      setKind(f.kind);
      setDigits(String(f.amount));
      setAccountId(f.account_id);
      setToAccountId(f.to_account_id);
      setCategoryId(f.category_id);
      setDate(f.date);
      setNote(f.note);
      setTagIds(f.tag_ids);
    });
  }, [db, txId]);

  useEffect(() => {
    if (!scheduleId) return;
    getSchedule(db, scheduleId).then((s) => {
      if (!s) return; // se eliminó mientras tanto: queda un formulario en blanco, que sigue siendo válido
      setKind(s.kind);
      setDigits(s.amount === null ? '' : String(s.amount));
      setAccountId(s.account_id);
      setCategoryId(s.category_id);
      setDate(s.next_date); // la fecha en que tocaba pagar; se puede cambiar con los botones de fecha
      setNote(s.title);
    });
  }, [db, scheduleId]);

  const accounts = accountsData ?? [];
  // Las cuentas archivadas no se ofrecen, salvo que el movimiento que se edita ya las use.
  const choices = accounts.filter((a) => a.archived === 0 || a.id === accountId || a.id === toAccountId);
  const fromId = accountId ?? choices[0]?.id ?? null;
  const isTransfer = kind === 'transfer';
  const amount = digits === '' ? 0 : Number(digits);

  const errors = {
    amount: amount <= 0 ? 'Escribe un monto mayor a 0.' : null,
    account: fromId === null ? (isTransfer ? 'Elige la cuenta de origen.' : 'Elige una cuenta.') : null,
    to: !isTransfer
      ? null
      : toAccountId === null
        ? 'Elige la cuenta de destino.'
        : toAccountId === fromId
          ? 'El origen y el destino deben ser distintos.'
          : null,
  };
  const hasErrors = !!(errors.amount || errors.account || errors.to);

  const changeKind = (k: TxKind) => {
    setKind(k);
    setCategoryId(null); // las categorías de gasto y de ingreso son distintas
  };
  const pickFrom = (aid: number) => {
    setAccountId(aid);
    if (toAccountId === aid) setToAccountId(null);
  };
  const toggleTag = (tid: number) =>
    setTagIds((prev) => (prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid]));
  const onAmountChange = (t: string) => setDigits(t.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12));

  // ponytail: solo Android por ahora; en iOS se usará el componente <DateTimePicker/> cuando lleguemos allí.
  const pickDate = () =>
    DateTimePickerAndroid.open({ value: fromISODate(date), mode: 'date', onValueChange: (_e, d) => setDate(toISODate(d)) });

  async function save() {
    setSubmitted(true);
    if (hasErrors || fromId === null) return;
    try {
      await saveTransaction(
        db,
        {
          kind,
          amount,
          account_id: fromId,
          to_account_id: toAccountId,
          category_id: categoryId,
          date,
          note: note.trim(),
          tag_ids: tagIds,
        },
        txId,
        scheduleId,
      );
      if (scheduleId) await syncNotifications(db); // el pago avanzó de fecha: se reprograma su aviso
      router.back();
    } catch {
      Alert.alert('No se pudo guardar', 'Intenta de nuevo.');
    }
  }

  function remove() {
    if (!txId) return;
    Alert.alert('¿Eliminar este movimiento?', 'Se ajustará el saldo de la cuenta. Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTransaction(db, txId);
            router.back();
          } catch {
            Alert.alert('No se pudo eliminar', 'Intenta de nuevo.');
          }
        },
      },
    ]);
  }

  const amountColor = kind === 'expense' ? c.expense : kind === 'income' ? c.income : c.primary;
  const kindCategories = categories.filter((k) => k.kind === kind);
  const isCustomDate = date !== todayISO() && date !== yesterdayISO();
  const err = (msg: string | null) => submitted && msg && <Text style={{ color: c.expense }}>{msg}</Text>;

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
      keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: txId ? 'Editar movimiento' : 'Nuevo movimiento' }} />

      <View style={styles.chips}>
        {KINDS.map((k) => (
          <Chip key={k.id} label={k.label} selected={k.id === kind} onPress={() => changeKind(k.id)} />
        ))}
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

      {accountsData && choices.length === 0 ? (
        <View style={[styles.notice, { borderColor: c.border }]}>
          <Text style={{ color: c.textMuted }}>Primero necesitas una cuenta para registrar movimientos.</Text>
          <Button label="Crear una cuenta" onPress={() => router.push('/cuenta')} variant="outline" />
        </View>
      ) : (
        <>
          <Text style={[styles.label, { color: c.textMuted }]}>{isTransfer ? 'Desde la cuenta' : 'Cuenta'}</Text>
          <View style={styles.chips}>
            {choices.map((a) => (
              <Chip
                key={a.id}
                label={a.name}
                icon={a.icon as IconName}
                color={a.color}
                selected={a.id === fromId}
                onPress={() => pickFrom(a.id)}
              />
            ))}
          </View>
          {err(errors.account)}

          {isTransfer && (
            <>
              <Text style={[styles.label, { color: c.textMuted }]}>Hacia la cuenta</Text>
              <View style={styles.chips}>
                {choices
                  .filter((a) => a.id !== fromId)
                  .map((a) => (
                    <Chip
                      key={a.id}
                      label={a.name}
                      icon={a.icon as IconName}
                      color={a.color}
                      selected={a.id === toAccountId}
                      onPress={() => setToAccountId(a.id)}
                    />
                  ))}
              </View>
              {err(errors.to)}
            </>
          )}
        </>
      )}

      {!isTransfer && (
        <>
          <Text style={[styles.label, { color: c.textMuted }]}>Categoría (opcional)</Text>
          <View style={styles.chips}>
            {kindCategories.map((k) => (
              <Chip
                key={k.id}
                label={k.name}
                icon={k.icon as IconName}
                color={k.color}
                selected={k.id === categoryId}
                onPress={() => setCategoryId(k.id === categoryId ? null : k.id)} // tocar de nuevo la quita
              />
            ))}
          </View>
        </>
      )}

      <Text style={[styles.label, { color: c.textMuted }]}>Fecha</Text>
      <View style={styles.chips}>
        <Chip label="Hoy" selected={date === todayISO()} onPress={() => setDate(todayISO())} />
        <Chip label="Ayer" selected={date === yesterdayISO()} onPress={() => setDate(yesterdayISO())} />
        <Chip
          label={isCustomDate ? formatDate(date) : 'Otra fecha'}
          icon="calendar-outline"
          selected={isCustomDate}
          onPress={pickDate}
        />
      </View>

      <Text style={[styles.label, { color: c.textMuted }]}>Etiquetas (opcional)</Text>
      {tags.length === 0 ? (
        <Text style={{ color: c.textMuted, fontSize: 13 }}>Aún no tienes etiquetas. Puedes crearlas en Ajustes.</Text>
      ) : (
        <View style={styles.chips}>
          {tags.map((t) => (
            <Chip key={t.id} label={t.name} color={t.color} selected={tagIds.includes(t.id)} onPress={() => toggleTag(t.id)} />
          ))}
        </View>
      )}

      <Text style={[styles.label, { color: c.textMuted }]}>Comentario (opcional)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Ej: almuerzo con el equipo"
        placeholderTextColor={c.textMuted}
        multiline
        maxLength={200}
        onFocus={onInputFocus}
        onBlur={onInputBlur}
        accessibilityLabel="Comentario"
        style={[styles.field, styles.note, { backgroundColor: c.surface, borderColor: c.border, color: c.text }]}
      />

      <View style={styles.actions}>
        <Button label={txId ? 'Guardar cambios' : 'Guardar'} onPress={save} />
        {txId && <Button label="Eliminar movimiento" onPress={remove} variant="danger" />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.md, gap: space.sm },
  label: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  field: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  amountInput: { flex: 1, paddingVertical: 12, fontSize: 28, fontWeight: '800' },
  note: { paddingVertical: 12, fontSize: 16, minHeight: 80, textAlignVertical: 'top' },
  notice: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, padding: space.md, gap: space.sm },
  actions: { gap: space.sm, marginTop: space.md },
});
