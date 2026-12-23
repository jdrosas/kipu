import { useEffect, useState } from 'react';
import { BackHandler, Image, Modal, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { promptUnlock, useLock } from '@/lock';
import { radius, space, typography, useTheme } from '@/theme';

const LEAVE_MS = 150;

// Pantalla de bloqueo: un <Modal> opaco que cubre TODO (barra flotante, formularios modales y también los diálogos propios,
// porque se monta después de DialogHost). Aparece opaca al instante (no deja ver la app ni un fotograma) y solo el contenido
// entra con fundido; al desbloquear, todo se funde. Reanimated respeta «reducir movimiento». El botón atrás cierra la app.
export function LockScreen() {
  const c = useTheme();
  const { locked, failed, prompt } = useLock();
  const [shown, setShown] = useState(locked);
  if (locked && !shown) setShown(true);

  const leave = useSharedValue(1);
  const enter = useSharedValue(0);
  useEffect(() => {
    if (locked) {
      leave.set(1);
      enter.set(withTiming(1, { duration: 200 }));
      return;
    }
    leave.set(withTiming(0, { duration: LEAVE_MS }));
    // ponytail: setTimeout y no el callback de la animación; con «reducir movimiento» el callback no es fiable.
    const t = setTimeout(() => {
      setShown(false);
      enter.set(0);
    }, LEAVE_MS);
    return () => clearTimeout(t);
  }, [locked, enter, leave]);

  // Prompt automático: al arrancar bloqueada, al bloquearse y al volver de segundo plano bloqueada.
  useEffect(() => {
    if (prompt > 0) promptUnlock();
  }, [prompt]);

  const root = useAnimatedStyle(() => ({ opacity: leave.get() }));
  const body = useAnimatedStyle(() => ({ opacity: enter.get() }));

  if (!shown) return null;
  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={() => BackHandler.exitApp()}>
      <Animated.View accessibilityViewIsModal style={[styles.root, { backgroundColor: c.background }, root]}>
        <Animated.View style={[styles.body, body]}>
          <Image source={require('../../assets/images/icon.png')} style={styles.logo} accessibilityLabel="Kipu" />
          <Text style={[typography.title, { color: c.text }]}>Kipu bloqueada</Text>
          <Text style={[typography.body, styles.center, { color: c.textMuted }]}>
            Verifica tu identidad para ver tus finanzas.
          </Text>
          {failed && (
            <Text accessibilityLiveRegion="polite" style={[typography.caption, styles.center, { color: c.expense }]}>
              No se pudo verificar tu identidad
            </Text>
          )}
          <View style={styles.action}>
            <Button label="Desbloquear" onPress={() => promptUnlock()} />
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg },
  body: { width: '100%', maxWidth: 340, alignItems: 'center', gap: space.md },
  logo: { width: 96, height: 96, borderRadius: radius.lg, marginBottom: space.sm },
  center: { textAlign: 'center' },
  action: { width: '100%', marginTop: space.sm },
});
