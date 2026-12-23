import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAccounts } from '@/accounts';
import { COLOR_PRESETS } from '@/color';
import { AmountField } from '@/components/AmountField';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ColorPicker } from '@/components/ColorPicker';
import { Field, FormGroup } from '@/components/Field';
import { IconPicker } from '@/components/IconPicker';
import { ListScreen } from '@/components/ListScreen';
import { pickDate, showAlert } from '@/dialogs';
import { formatDate, todayISO } from '@/format';
import { deleteGoal, getGoal, saveGoal } from '@/goals';
import { DEFAULT_GOAL_ICON, GOAL_ICONS, type IconName } from '@/icons';
import { space, typography, useTheme } from '@/theme';
import { useKeyboardScroll } from '@/useKeyboardScroll';

export default function Meta() {
  const c = useTheme();
  const db = useSQLiteContext();
  const { ref: scrollRef, bottomSpace, onInputFocus, onInputBlur } = useKeyboardScroll();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const goalId = id ? Number(id) : undefined;

  const accountsData = useAccounts();

  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(DEFAULT_GOAL_ICON);
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [accountId, setAccountId] = useState<number | null>(null); // null = aún no eligió: se usa la primera cuenta
  const [target, setTarget] = useState(0); // pesos enteros; 0 = vacío
  const [dueDate, setDueDate] = useState<string | null>(null); // null = sin fecha
  const [submitted, setSubmitted] = useState(false);

  // Al editar, carga la meta existente en el formulario.
  useEffect(() => {
    if (!goalId) return;
    getGoal(db, goalId).then((g) => {
      if (!g) return router.back();
      setName(g.name);
      setIcon(g.icon);
      setColor(g.color);
      setAccountId(g.account_id);
      setTarget(g.target);
      setDueDate(g.due_date);
    });
  }, [db, goalId]);

  // Las cuentas archivadas no se ofrecen, salvo que la meta que se edita ya viva en una.
  const accounts = (accountsData ?? []).filter((a) => a.archived === 0 || a.id === accountId);
  const fromId = accountId ?? accounts[0]?.id ?? null;

  const errors = {
    name: name.trim() === '' ? 'Escribe un nombre.' : null,
    target: target <= 0 ? 'Escribe un monto mayor a 0.' : null,
    account: fromId === null ? 'Elige una cuenta.' : null,
  };
  const hasErrors = !!(errors.name || errors.target || errors.account);

  const openCalendar = async () => {
    const picked = await pickDate(dueDate ?? todayISO()); // calendario propio; null = canceló
    if (picked) setDueDate(picked);
  };

  async function save() {
    setSubmitted(true);
    if (hasErrors || fromId === null) return;
    try {
      await saveGoal(db, { name: name.trim(), icon, color, account_id: fromId, target, due_date: dueDate }, goalId);
      router.back();
    } catch {
      showAlert('No se pudo guardar', 'Intenta de nuevo.');
    }
  }

  function remove() {
    if (!goalId) return;
    showAlert(`¿Eliminar «${name}»?`, 'Solo se borra la meta: la cuenta y sus movimientos no se tocan.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteGoal(db, goalId);
            router.back();
          } catch {
            showAlert('No se pudo eliminar', 'Intenta de nuevo.');
          }
        },
      },
    ]);
  }

  return (
    <ListScreen
      scrollRef={scrollRef}
      bottomSpace={bottomSpace}
      actionLabel={goalId ? 'Guardar cambios' : 'Guardar'}
      onAction={save}>
      <Stack.Screen options={{ title: goalId ? 'Editar meta' : 'Nueva meta' }} />

      <Field
        index={0}
        label="Nombre"
        value={name}
        onChangeText={setName}
        placeholder="Ej: Vacaciones, Fondo de emergencia…"
        maxLength={40}
        accessibilityLabel="Nombre de la meta"
        error={submitted ? errors.name : null}
      />

      <FormGroup index={1} label="Símbolo">
        <IconPicker icons={GOAL_ICONS} value={icon} color={color} onChange={setIcon} />
      </FormGroup>

      <FormGroup index={2} label="Color">
        <ColorPicker value={color} onChange={setColor} onInputFocus={onInputFocus} onInputBlur={onInputBlur} />
      </FormGroup>

      <FormGroup row={!(accountsData && accounts.length === 0)} index={3} label="Cuenta donde ahorras" error={submitted ? errors.account : null}>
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
      <Text style={[typography.caption, { color: c.textMuted }]}>
        El avance de la meta es el saldo de esa cuenta: ahorra transfiriendo dinero a ella.
      </Text>

      <AmountField index={4} label="Monto objetivo" amount={target} color={c.primary} error={submitted ? errors.target : null} onChange={setTarget} />

      <FormGroup index={5} label="Fecha límite (opcional)">
        <View style={styles.row}>
          <Chip
            label={dueDate ? formatDate(dueDate) : 'Elegir fecha'}
            icon="calendar-outline"
            selected={dueDate !== null}
            onPress={openCalendar}
          />
          {dueDate && <Chip label="Quitar fecha" icon="close-outline" selected={false} onPress={() => setDueDate(null)} />}
        </View>
      </FormGroup>

      {goalId && <Button label="Eliminar meta" onPress={remove} variant="danger" />}
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
