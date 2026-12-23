import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { formatCOP, formatDate } from '@/format';
import { withoutLock } from '@/lock';
import { notifyAt } from '@/recurrence';
import { getSchedules } from '@/schedules';

const CHANNEL = 'recordatorios';

// Si la app está abierta cuando llega la hora, el aviso se muestra igual.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

// Canal de Android propio (nombre visible en los ajustes del teléfono). Si crearlo falla —en algunas combinaciones de
// Android/Expo Go la librería lanza un error nativo—, los avisos siguen funcionando con el canal por defecto de la librería.
let channelId: string | undefined;
let channelError = '';

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Pagos y recordatorios', importance: AndroidImportance.DEFAULT });
    channelId = CHANNEL;
    channelError = '';
  } catch (e) {
    channelId = undefined;
    channelError = e instanceof Error ? e.message : String(e);
    console.warn('ensureChannel', e);
  }
}

export type PermissionResult = { granted: boolean; detail: string };

// Pide permiso si hace falta. `detail` explica el resultado (útil para diagnosticar fallos propios del dispositivo).
export async function requestNotificationPermission(): Promise<PermissionResult> {
  try {
    await ensureChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return { granted: true, detail: `ya concedido${channelError ? '; canal propio no disponible' : ''}` };
    if (!current.canAskAgain) return { granted: false, detail: `el sistema bloqueó preguntar de nuevo (estado: ${current.status})` };
    const asked = await withoutLock(() => Notifications.requestPermissionsAsync());
    return { granted: asked.granted, detail: `respuesta del sistema: ${asked.status}` };
  } catch (e) {
    console.warn('requestNotificationPermission', e);
    return { granted: false, detail: `error: ${e instanceof Error ? e.message : String(e)}` };
  }
}

// Deja programados exactamente los avisos que corresponden HOY: una notificación por cada pago o recordatorio
// activo, a las 9:00 del día de aviso. Se borran todos y se vuelven a crear, así nunca queda un aviso viejo
// (editar, pausar, eliminar, importar un respaldo…). Con unas pocas decenas de registros es instantáneo.
// Nunca lanza: si fallan las notificaciones, guardar o eliminar datos no debe fallar por eso.
export async function syncNotifications(db: SQLiteDatabase): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await ensureChannel();

    const now = Date.now();
    for (const s of await getSchedules(db)) {
      if (!s.active) continue;
      const at = notifyAt(s.next_date, s.notify_days_before);
      if (at.getTime() <= now) continue; // ya pasó: lo que vence se ve en «Pendientes» de Inicio
      const when = s.notify_days_before === 0 ? 'Es hoy' : `Es el ${formatDate(s.next_date)}`;
      await Notifications.scheduleNotificationAsync({
        content: { title: s.title, body: s.amount ? `${formatCOP(s.amount)} · ${when}` : when },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId },
      });
    }
  } catch (e) {
    console.warn('syncNotifications', e);
  }
}

// Un aviso de prueba en 5 segundos: sirve para comprobar que el permiso y las notificaciones funcionan.
export async function sendTestNotification(): Promise<PermissionResult> {
  const permission = await requestNotificationPermission();
  if (!permission.granted) return permission;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Kipu', body: 'Así se verán tus avisos de pagos y recordatorios.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId },
  });
  return permission;
}
