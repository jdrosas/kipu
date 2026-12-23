import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { getAccount, saveAccount, setArchived } from '@/accounts';
import { COLOR_PRESETS } from '@/color';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ColorPicker } from '@/components/ColorPicker';
import { Field, FormGroup } from '@/components/Field';
import { IconPicker } from '@/components/IconPicker';
import { ListScreen } from '@/components/ListScreen';
import { showAlert } from '@/dialogs';
import { formatCOP, formatNumber } from '@/format';
import { ACCOUNT_ICONS, DEFAULT_ACCOUNT_ICON } from '@/icons';
import { space, typography, useTheme } from '@/theme';
import { useKeyboardScroll } from '@/useKeyboardScroll';

export default function Cuenta() {
  const c = useTheme();
  const db = useSQLiteContext();
  const { ref: scrollRef, bottomSpace, onInputFocus, onInputBlur } = useKeyboardScroll();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const accountId = id ? Number(id) : undefined;

  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(DEFAULT_ACCOUNT_ICON);
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [digits, setDigits] = useState(''); // solo dígitos: el monto sin signo ni puntos
  const [debt, setDebt] = useState(false); // true = el saldo inicial es negativo
  const [archived, setArchivedState] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Al editar, carga la cuenta existente en el formulario.
  useEffect(() => {
    if (!accountId) return;
    getAccount(db, accountId).then((a) => {
      if (!a) return router.back();
      setName(a.name);
      setIcon(a.icon);
      setColor(a.color);
      setDigits(a.initial_balance === 0 ? '' : String(Math.abs(a.initial_balance)));
      setDebt(a.initial_balance < 0);
      setArchivedState(a.archived === 1);
    });
  }, [db, accountId]);

  const amount = digits === '' ? 0 : Number(digits);
  const nameError = name.trim() === '' ? 'Escribe un nombre.' : null;

  // Deja solo dígitos (máx. 12), sin ceros a la izquierda. El formato con puntos se aplica al mostrarlo.
  const onAmountChange = (t: string) => setDigits(t.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 12));

  async function save() {
    setSubmitted(true);
    if (nameError) return;
    try {
      const initial_balance = debt ? -amount : amount;
      await saveAccount(db, { name: name.trim(), icon, color, initial_balance }, accountId);
      router.back();
    } catch {
      showAlert('No se pudo guardar', 'Intenta de nuevo.');
    }
  }

  function toggleArchive() {
    if (!accountId) return;
    const run = async () => {
      try {
        await setArchived(db, accountId, !archived);
        router.back();
      } catch {
        showAlert('No se pudo completar', 'Intenta de nuevo.');
      }
    };
    if (archived) return run();
    showAlert(
      `¿Archivar «${name}»?`,
      'Dejará de sumar en tu saldo total. Sus movimientos se conservan y puedes restaurarla desde Cuentas.',
      [{ text: 'Cancelar', style: 'cancel' }, { text: 'Archivar', style: 'destructive', onPress: run }],
    );
  }

  const debtColor = debt ? c.expense : c.text;

  return (
    <ListScreen scrollRef={scrollRef} bottomSpace={bottomSpace} actionLabel="Guardar" onAction={save}>
      <Stack.Screen options={{ title: accountId ? 'Editar cuenta' : 'Nueva cuenta' }} />

      <Field
        index={0}
        label="Nombre"
        value={name}
        onChangeText={setName}
        placeholder="Ej: Bancolombia, Efectivo…"
        maxLength={40}
        accessibilityLabel="Nombre de la cuenta"
        error={submitted ? nameError : null}
      />

      <FormGroup index={1} label="Símbolo">
        <IconPicker icons={ACCOUNT_ICONS} value={icon} color={color} onChange={setIcon} />
      </FormGroup>

      <FormGroup index={2} label="Saldo inicial">
        <View style={styles.balance}>
          <View style={styles.chips}>
            <Chip fit label="A favor" selected={!debt} onPress={() => setDebt(false)} />
            <Chip fit label="Deuda" selected={debt} onPress={() => setDebt(true)} />
          </View>
          <Field
            amount
            color={debtColor}
            left={<Text style={[typography.heading, { color: debt ? c.expense : c.textMuted }]}>{debt ? '-$' : '$'}</Text>}
            value={digits === '' ? '' : formatNumber(amount)}
            onChangeText={onAmountChange}
            placeholder="0"
            keyboardType="numeric"
            accessibilityLabel={debt ? 'Deuda inicial en pesos' : 'Saldo inicial en pesos'}
          />
          <Text style={[typography.caption, { color: c.textMuted }]}>
            Lo que tiene hoy la cuenta, antes de registrar movimientos en Kipu.
            {debt && amount > 0 ? ` Quedará como ${formatCOP(-amount)}.` : ''}
          </Text>
        </View>
      </FormGroup>

      <FormGroup index={3} label="Color">
        <ColorPicker value={color} onChange={setColor} onInputFocus={onInputFocus} onInputBlur={onInputBlur} />
      </FormGroup>

      {accountId && (
        <Button
          label={archived ? 'Restaurar cuenta' : 'Archivar cuenta'}
          onPress={toggleArchive}
          variant={archived ? 'outline' : 'danger'}
        />
      )}
    </ListScreen>
  );
}

const styles = StyleSheet.create({
  balance: { gap: space.sm },
  chips: { flexDirection: 'row', gap: space.sm },
});
