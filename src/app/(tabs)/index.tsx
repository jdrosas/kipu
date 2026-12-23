import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccounts } from '@/accounts';
import { AccountRow } from '@/components/AccountRow';
import { AccountSelector } from '@/components/AccountSelector';
import { BAR_HEIGHT, CollapsedBar, type BreakdownSummary } from '@/components/CollapsedBar';
import { Fab, FAB_SPACE } from '@/components/Fab';
import { HomeBreakdown } from '@/components/HomeBreakdown';
import { Pending } from '@/components/Pending';
import { TransactionRow } from '@/components/TransactionRow';
import { formatCOP } from '@/format';
import type { IconName } from '@/icons';
import { getDueSchedules } from '@/schedules';
import { getSetting, setSetting } from '@/settings';
import { useTabBarSpace } from '@/tabBarSpace';
import { radius, space, spring, typography, useTheme } from '@/theme';
import { getRecentTransactions } from '@/transactions';
import { useFocusQuery } from '@/useFocusQuery';

function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const c = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.section, { color: c.text }]}>{title}</Text>
      {action && (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}>
          <Text style={{ color: c.primary, fontWeight: '600' }}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

// Saldo grande. Al cambiar el valor (cuenta distinta) hace un fundido corto con leve subida; no anima la primera
// carga (`ready` aún falso) ni el primer valor real. Reanimated respeta «reducir movimiento» por defecto.
function Balance({ value, ready, color }: { value: number; ready: boolean; color: string }) {
  const shown = useRef<number | null>(null);
  const fade = useSharedValue(1);
  useEffect(() => {
    if (!ready) return;
    if (shown.current !== null && shown.current !== value) {
      fade.set(0);
      fade.set(withTiming(1, { duration: 220 }));
    }
    shown.current = value;
  }, [value, ready, fade]);
  const style = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ translateY: (1 - fade.get()) * 8 }] }));
  return (
    <Animated.Text
      style={[styles.balance, { color }, style]}
      numberOfLines={1}
      adjustsFontSizeToFit
      accessibilityLabel={`Saldo ${formatCOP(value)}`}>
      {formatCOP(value)}
    </Animated.Text>
  );
}

const HOME_ACCOUNT = 'home_account'; // id de la cuenta que ve Inicio; vacío = Total

// Transición dona → franja fija, ligada al scroll: empieza cuando el borde de la dona llega a donde estará la franja
// y termina tras recorrer ~70 % de su altura.
const COLLAPSE_LEAD = BAR_HEIGHT + space.md;
const COLLAPSE_SPAN = 0.7;

export default function Inicio() {
  const c = useTheme();
  const tabSpace = useTabBarSpace();
  const db = useSQLiteContext();
  const accounts = useAccounts();
  const recent = useFocusQuery(getRecentTransactions);
  // Cambiar `reload` hace que la consulta sea otra función y se vuelva a ejecutar (tras «Omitir» o «Listo»).
  const [reload, setReload] = useState(0);
  const dueQuery = useCallback((db: SQLiteDatabase) => (reload >= 0 ? getDueSchedules(db) : Promise.resolve([])), [reload]);
  const due = useFocusQuery(dueQuery);

  // undefined = leyendo la preferencia; null = Total.
  const [savedId, setSavedId] = useState<number | null | undefined>(undefined);
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    getSetting(db, HOME_ACCOUNT).then((v) => setSavedId(v ? Number(v) : null));
  }, [db]);

  const active = accounts?.filter((a) => a.archived === 0) ?? [];
  const total = active.reduce((sum, a) => sum + a.balance, 0);
  // Si la cuenta guardada ya no existe o está archivada, se cae a Total.
  const selected = active.find((a) => a.id === savedId) ?? null;
  const balance = selected ? selected.balance : total;
  const ready = accounts !== null && savedId !== undefined;

  const select = (id: number | null) => {
    setSavedId(id);
    setPicking(false);
    setSetting(db, HOME_ACCOUNT, id === null ? '' : String(id));
  };
  const close = useCallback(() => setPicking(false), []);
  // Si se cambia de pestaña con el menú abierto, no debe estar abierto al volver.
  useFocusEffect(useCallback(() => close, [close]));

  // El menú va a nivel de pantalla (no dentro del ScrollView): en Android un hijo que sale de los límites de su padre no
  // recibe toques. Se mide la píldora respecto a la pantalla para colocarlo justo debajo.
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const pillRef = useRef<ComponentRef<typeof View>>(null);
  const [menuTop, setMenuTop] = useState(0);
  const openMenu = () => {
    if (!rootRef.current) return;
    pillRef.current?.measureLayout(rootRef.current, (_x, y, _w, h) => {
      setMenuTop(y + h + space.xs);
      setPicking(true);
    });
  };

  // Progreso 0..1 de la transición, calculado en el hilo de UI a partir del scroll (sin estado por fotograma).
  const scrollY = useSharedValue(0);
  const collapseStart = useSharedValue(Number.MAX_SAFE_INTEGER); // hasta medir la dona, el progreso se queda en 0
  const collapseLen = useSharedValue(1);
  const progress = useDerivedValue(() => Math.min(Math.max((scrollY.get() - collapseStart.get()) / collapseLen.get(), 0), 1));
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  const onDonutLayout = useCallback(
    (top: number, height: number) => {
      collapseStart.set(Math.max(top - COLLAPSE_LEAD, 0));
      collapseLen.set(Math.max(height * COLLAPSE_SPAN, 1));
    },
    [collapseStart, collapseLen],
  );
  const [summary, setSummary] = useState<BreakdownSummary | null>(null);

  // Gira el chevron al abrir/cerrar (reanimated respeta «reducir movimiento»).
  const open = useSharedValue(0);
  useEffect(() => {
    open.set(withSpring(picking ? 1 : 0, spring));
  }, [picking, open]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${open.get() * 180}deg` }] }));

  return (
    <SafeAreaView ref={rootRef} edges={['top']} style={[styles.screen, { backgroundColor: c.background }]}>
      {/* Envoltorio: la franja fija se posiciona respecto a él (empieza justo bajo la zona segura), no respecto al padding. */}
      <View style={styles.main}>
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={[styles.content, { paddingBottom: tabSpace + FAB_SPACE }]}>
          <View style={styles.header}>
            <Pressable
              ref={pillRef}
              onPress={openMenu}
              hitSlop={{ top: 6, bottom: 6 }}
              accessibilityRole="button"
              accessibilityState={{ expanded: picking }}
              accessibilityLabel={`Cuenta: ${selected ? selected.name : 'Total'}, cambiar`}
              style={[styles.selector, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name={(selected?.icon as IconName | undefined) ?? 'wallet-outline'} size={16} color={selected?.color ?? c.primary} />
              <Text style={[styles.accountName, { color: c.text }]} numberOfLines={1}>
                {selected ? selected.name : 'Total'}
              </Text>
              <Animated.View style={chevron}>
                <Ionicons name="chevron-down" size={16} color={c.textMuted} />
              </Animated.View>
            </Pressable>
            <Text style={[styles.balanceLabel, { color: c.textMuted }]}>{selected ? 'Saldo de la cuenta' : 'Saldo total'}</Text>
            <Balance value={balance} ready={ready} color={c.text} />
          </View>

          {ready && (
            <HomeBreakdown accountId={selected?.id ?? null} collapse={progress} onSummary={setSummary} onDonutLayout={onDonutLayout} />
          )}

          {due && due.length > 0 && (
            <>
              <SectionHeader title="Pendientes" action="Administrar" onAction={() => router.push('/habituales')} />
              <Pending items={due} onChanged={() => setReload((n) => n + 1)} />
            </>
          )}

          <SectionHeader title="Mis cuentas" action="Administrar" onAction={() => router.push('/cuentas')} />
          {accounts && active.length === 0 ? (
            <Pressable
              onPress={() => router.push('/cuenta')}
              accessibilityRole="button"
              style={[styles.empty, { borderColor: c.border }]}>
              <Text style={{ color: c.primary, fontWeight: '600' }}>+ Crea tu primera cuenta</Text>
              <Text style={{ color: c.textMuted, textAlign: 'center' }}>Por ejemplo: Efectivo, tu banco o una tarjeta.</Text>
            </Pressable>
          ) : (
            active.map((a) => (
              <AccountRow key={a.id} account={a} onPress={() => router.push({ pathname: '/cuenta', params: { id: a.id } })} />
            ))
          )}

          <SectionHeader title="Últimos movimientos" action="Ver todos" onAction={() => router.navigate('/movimientos')} />
          {recent && recent.length === 0 && (
            <Text style={{ color: c.textMuted }}>Aún no hay movimientos. Registra el primero con el botón +.</Text>
          )}
          {recent?.map((t) => (
            <TransactionRow key={t.id} item={t} onPress={() => router.push({ pathname: '/movimiento', params: { id: t.id } })} />
          ))}
        </Animated.ScrollView>
        <CollapsedBar progress={progress} summary={summary} />
      </View>

      <Fab label="Nuevo movimiento" onPress={() => router.push('/movimiento')} />

      {picking && (
        <AccountSelector accounts={active} total={total} selectedId={selected?.id ?? null} top={menuTop} onSelect={select} onClose={close} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  main: { flex: 1 },
  content: { padding: space.md, gap: space.sm }, // el paddingBottom (barra flotante + botón +) se calcula en el componente
  // Compacto: píldora de 32 px (el área táctil llega a 44 con hitSlop), etiqueta pegada al saldo.
  header: { alignItems: 'center', paddingVertical: space.xs },
  // maxWidth 100%: un nombre largo se trunca dentro de la píldora sin empujar ni descentrar nada.
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 32,
    maxWidth: '100%',
    paddingHorizontal: space.md,
    marginBottom: space.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
  },
  accountName: { ...typography.body, fontWeight: '600', flexShrink: 1 },
  balanceLabel: typography.caption,
  balance: { fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center', alignSelf: 'stretch' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.sm },
  section: { fontSize: 18, fontWeight: '700' },
  empty: {
    alignItems: 'center',
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
});
