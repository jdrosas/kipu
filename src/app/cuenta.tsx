import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { getAccount, saveAccount, setArchived } from '@/accounts';
import { COLOR_PRESETS } from '@/color';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ColorPicker } from '@/components/ColorPicker';
import { IconPicker } from '@/components/IconPicker';
import { showAlert } from '@/dialogs';
import { formatCOP, formatNumber } from '@/format';
import { ACCOUNT_ICONS, DEFAULT_ACCOUNT_ICON } from '@/icons';
import { radius, space, useTheme } from '@/theme';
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

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
      keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: accountId ? 'Editar cuenta' : 'Nueva cuenta' }} />

      <Text style={[styles.label, { color: c.textMuted }]}>Nombre</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Ej: Bancolombia, Efectivo…"
        placeholderTextColor={c.textMuted}
        maxLength={40}
        accessibilityLabel="Nombre de la cuenta"
        style={[styles.field, styles.input, { backgroundColor: c.surface, borderColor: c.border, color: c.text }]}
      />
      {submitted && nameError && <Text style={{ color: c.expense }}>{nameError}</Text>}

      <Text style={[styles.label, { color: c.textMuted }]}>Símbolo</Text>
      <IconPicker icons={ACCOUNT_ICONS} value={icon} color={color} onChange={setIcon} />

      <Text style={[styles.label, { color: c.textMuted }]}>Saldo inicial</Text>
      <View style={styles.chips}>
        <Chip label="A favor" selected={!debt} onPress={() => setDebt(false)} />
        <Chip label="Deuda" selected={debt} onPress={() => setDebt(true)} />
      </View>
      <View style={[styles.field, styles.amountRow, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={{ color: debt ? c.expense : c.textMuted, fontSize: 16 }}>{debt ? '-$' : '$'}</Text>
        <TextInput
          value={digits === '' ? '' : formatNumber(amount)}
          onChangeText={onAmountChange}
          placeholder="0"
          placeholderTextColor={c.textMuted}
          keyboardType="numeric"
          accessibilityLabel={debt ? 'Deuda inicial en pesos' : 'Saldo inicial en pesos'}
          style={[styles.amountInput, { color: debt ? c.expense : c.text }]}
        />
      </View>
      <Text style={{ color: c.textMuted, fontSize: 13 }}>
        Lo que tiene hoy la cuenta, antes de registrar movimientos en Kipu.
        {debt && amount > 0 ? ` Quedará como ${formatCOP(-amount)}.` : ''}
      </Text>

      <Text style={[styles.label, { color: c.textMuted }]}>Color</Text>
      <ColorPicker value={color} onChange={setColor} onInputFocus={onInputFocus} onInputBlur={onInputBlur} />

      <View style={styles.actions}>
        <Button label="Guardar" onPress={save} />
        {accountId && (
          <Button
            label={archived ? 'Restaurar cuenta' : 'Archivar cuenta'}
            onPress={toggleArchive}
            variant={archived ? 'outline' : 'danger'}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.md, gap: space.sm },
  label: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: space.sm },
  field: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md },
  input: { paddingVertical: 12, fontSize: 16 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  amountInput: { flex: 1, paddingVertical: 12, fontSize: 20, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  actions: { gap: space.sm, marginTop: space.md },
});
