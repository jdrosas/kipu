import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAccounts } from '@/accounts';
import { getBudgetStatus } from '@/budgets';
import { useCategories } from '@/categories';
import { AmountField } from '@/components/AmountField';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Field, FormGroup } from '@/components/Field';
import { ListScreen } from '@/components/ListScreen';
import { pickDate, showAlert } from '@/dialogs';
import { formatCOP, formatDate, todayISO, yesterdayISO } from '@/format';
import type { IconName } from '@/icons';
import { syncNotifications } from '@/reminders';
import { getSchedule } from '@/schedules';
import { useTags } from '@/tags';
import { space, typography, useTheme } from '@/theme';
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
  const [digits, setDigits] = useState(''); // monto: solo dígitos (lo fija la calculadora); el formato con puntos se aplica al mostrarlo
  const [accountId, setAccountId] = useState<number | null>(null); // null = aún no eligió: se usa la primera cuenta
  const [toAccountId, setToAccountId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [date, setDate] = useState(todayISO);
  const [note, setNote] = useState('');
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  // Gasto tal como estaba guardado al abrir la edición: sirve para saber si el aviso de presupuesto ya se había dado.
  const [original, setOriginal] = useState<{ kind: TxKind; amount: number; category_id: number | null; date: string } | null>(null);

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
      setOriginal({ kind: f.kind, amount: f.amount, category_id: f.category_id, date: f.date });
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

  const openCalendar = async () => {
    const picked = await pickDate(date); // calendario propio; null = canceló
    if (picked) setDate(picked);
  };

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
      await warnIfOverBudget();
      router.back();
    } catch {
      showAlert('No se pudo guardar', 'Intenta de nuevo.');
    }
  }

  // Ya guardado: avisa si ESTE gasto es el que hace pasar el tope mensual de su categoría (una sola vez; no bloquea nada).
  // El diálogo vive en la raíz, así que sigue visible aunque la pantalla se cierre enseguida.
  async function warnIfOverBudget() {
    if (kind !== 'expense' || categoryId === null) return;
    try {
      const status = await getBudgetStatus(db, categoryId, date);
      if (!status || status.spent <= status.budget) return;
      // `spent` ya incluye el monto nuevo. Antes de guardar, el gasto contaba con su monto anterior solo si era
      // un gasto de la misma categoría y del mismo mes.
      const wasCounted =
        original?.kind === 'expense' && original.category_id === categoryId && original.date.slice(0, 7) === date.slice(0, 7);
      const before = status.spent - amount + (wasCounted ? original.amount : 0);
      if (before > status.budget) return;
      const name = categories.find((k) => k.id === categoryId)?.name ?? 'la categoría';
      showAlert(`Pasaste el presupuesto de ${name}`, `${formatCOP(status.spent)} de ${formatCOP(status.budget)}`);
    } catch {
      // El aviso es un extra: si falla la consulta, el movimiento ya está guardado y no se molesta al usuario.
    }
  }

  function remove() {
    if (!txId) return;
    showAlert('¿Eliminar este movimiento?', 'Se ajustará el saldo de la cuenta. Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTransaction(db, txId);
            router.back();
          } catch {
            showAlert('No se pudo eliminar', 'Intenta de nuevo.');
          }
        },
      },
    ]);
  }

  const amountColor = kind === 'expense' ? c.expense : kind === 'income' ? c.income : c.primary;
  const kindCategories = categories.filter((k) => k.kind === kind);
  const isCustomDate = date !== todayISO() && date !== yesterdayISO();
  const kindColor = { expense: c.expense, income: c.income, transfer: c.primary };

  return (
    <ListScreen
      scrollRef={scrollRef}
      bottomSpace={bottomSpace}
      actionLabel={txId ? 'Guardar cambios' : 'Guardar'}
      onAction={save}>
      <Stack.Screen options={{ title: txId ? 'Editar movimiento' : 'Nuevo movimiento' }} />

      <FormGroup label="Tipo" index={0}>
        <View style={styles.kinds}>
          {KINDS.map((k) => (
            <Chip key={k.id} fit label={k.label} color={kindColor[k.id]} selected={k.id === kind} onPress={() => changeKind(k.id)} />
          ))}
        </View>
      </FormGroup>

      <AmountField
        index={1}
        amount={amount}
        color={amountColor}
        error={submitted ? errors.amount : null}
        onChange={(v) => setDigits(String(v))}
      />

      {accountsData && choices.length === 0 ? (
        <Card style={styles.notice}>
          <Text style={{ color: c.textMuted }}>Primero necesitas una cuenta para registrar movimientos.</Text>
          <Button label="Crear una cuenta" onPress={() => router.push('/cuenta')} variant="outline" />
        </Card>
      ) : (
        <>
          <FormGroup row index={2} label={isTransfer ? 'Desde la cuenta' : 'Cuenta'} error={submitted ? errors.account : null}>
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
          </FormGroup>

          {isTransfer && (
            <FormGroup row label="Hacia la cuenta" error={submitted ? errors.to : null}>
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
            </FormGroup>
          )}
        </>
      )}

      {!isTransfer && (
        <FormGroup row index={3} label="Categoría (opcional)">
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
        </FormGroup>
      )}

      <FormGroup row index={4} label="Fecha">
        <Chip label="Hoy" selected={date === todayISO()} onPress={() => setDate(todayISO())} />
        <Chip label="Ayer" selected={date === yesterdayISO()} onPress={() => setDate(yesterdayISO())} />
        <Chip
          label={isCustomDate ? formatDate(date) : 'Otra fecha'}
          icon="calendar-outline"
          selected={isCustomDate}
          onPress={openCalendar}
        />
      </FormGroup>

      <FormGroup row={tags.length > 0} index={5} label="Etiquetas (opcional)">
        {tags.length === 0 ? (
          <Text style={[typography.caption, { color: c.textMuted }]}>Aún no tienes etiquetas. Puedes crearlas en Ajustes.</Text>
        ) : (
          tags.map((t) => (
            <Chip key={t.id} label={t.name} color={t.color} selected={tagIds.includes(t.id)} onPress={() => toggleTag(t.id)} />
          ))
        )}
      </FormGroup>

      <Field
        index={6}
        label="Comentario (opcional)"
        value={note}
        onChangeText={setNote}
        placeholder="Ej: almuerzo con el equipo"
        multiline
        maxLength={200}
        onFocus={onInputFocus}
        onBlur={onInputBlur}
        accessibilityLabel="Comentario"
      />

      {txId && <Button label="Eliminar movimiento" onPress={remove} variant="danger" />}
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  kinds: { flexDirection: 'row', gap: space.sm },
  notice: { borderWidth: 1, borderStyle: 'dashed', gap: space.sm },
});
