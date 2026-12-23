import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ACCOUNT_ICONS, DEFAULT_ACCOUNT_ICON, getAccount, saveAccount, setArchived } from '@/accounts';
import { COLOR_PRESETS } from '@/color';
import { ColorPicker } from '@/components/ColorPicker';
import { IconPicker } from '@/components/IconPicker';
import { formatCOP, formatNumber } from '@/format';
import { radius, space, useTheme } from '@/theme';

export default function Cuenta() {
  const c = useTheme();
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const accountId = id ? Number(id) : undefined;

  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(DEFAULT_ACCOUNT_ICON);
  const [color, setColor] = useState(COLOR_PRESETS[0]);
  const [digits, setDigits] = useState(''); // solo dígitos: el monto sin signo ni puntos
  const [debt, setDebt] = useState(false); // true = el saldo inicial es negativo
  const [archived, setArchivedState] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // En Android el teclado se dibuja ENCIMA de la pantalla. Guardamos su altura como espacio extra
  // al final del formulario, para poder desplazarnos hasta lo que queda debajo.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollOnShow = useRef(false); // true mientras el campo del color hex tiene el foco
  const scrollToEnd = () => scrollRef.current?.scrollToEnd({ animated: true });

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      if (scrollOnShow.current) setTimeout(scrollToEnd, 50); // espera a que el espacio extra se pinte
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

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
      Alert.alert('No se pudo guardar', 'Intenta de nuevo.');
    }
  }

  function toggleArchive() {
    if (!accountId) return;
    const run = async () => {
      try {
        await setArchived(db, accountId, !archived);
        router.back();
      } catch {
        Alert.alert('No se pudo completar', 'Intenta de nuevo.');
      }
    };
    if (archived) return run();
    Alert.alert(
      `¿Archivar «${name}»?`,
      'Dejará de sumar en tu saldo total. Sus movimientos se conservan y puedes restaurarla desde Cuentas.',
      [{ text: 'Cancelar', style: 'cancel' }, { text: 'Archivar', style: 'destructive', onPress: run }],
    );
  }

  const chip = (selected: boolean) => [
    styles.chip,
    { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primary + '22' : c.surface },
  ];

  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[styles.content, { paddingBottom: space.md + keyboardHeight }]}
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
        {[
          { isDebt: false, label: 'A favor' },
          { isDebt: true, label: 'Deuda' },
        ].map((o) => (
          <Pressable
            key={o.label}
            onPress={() => setDebt(o.isDebt)}
            accessibilityRole="button"
            accessibilityState={{ selected: debt === o.isDebt }}
            style={chip(debt === o.isDebt)}>
            <Text style={{ color: debt === o.isDebt ? c.primary : c.text, fontWeight: '600' }}>{o.label}</Text>
          </Pressable>
        ))}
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
      <ColorPicker
        value={color}
        onChange={setColor}
        onInputFocus={() => {
          scrollOnShow.current = true;
          if (Keyboard.isVisible()) setTimeout(scrollToEnd, 50); // el teclado ya estaba abierto
        }}
        onInputBlur={() => {
          scrollOnShow.current = false;
        }}
      />

      <Pressable onPress={save} accessibilityRole="button" style={[styles.button, { backgroundColor: c.primary }]}>
        <Text style={styles.buttonText}>Guardar</Text>
      </Pressable>

      {accountId && (
        <Pressable
          onPress={toggleArchive}
          accessibilityRole="button"
          style={[styles.button, { borderWidth: 1, borderColor: archived ? c.primary : c.expense }]}>
          <Text style={[styles.buttonText, { color: archived ? c.primary : c.expense }]}>
            {archived ? 'Restaurar cuenta' : 'Archivar cuenta'}
          </Text>
        </Pressable>
      )}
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
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: space.md, paddingVertical: 10 },
  button: { borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: space.md },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
