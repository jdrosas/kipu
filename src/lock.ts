import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { showAlert } from '@/dialogs';
import { shouldLock } from '@/lockRule';
import { getSetting, setSetting } from '@/settings';

// Bloqueo de la app con la huella, el rostro o el PIN/patrón del propio teléfono: Kipu no guarda ningún PIN ni secreto.
// Almacén mínimo a nivel de módulo (sin Provider), igual que theme.ts y dialogs.ts. Ajustes (tabla settings, fuera del respaldo):
//   lock_enabled '1'/'0' · lock_timeout segundos como texto ('-1' solo al abrir, '0' inmediato, '30', '60', '300') · lock_privacy '1'/'0'
const ENABLED_KEY = 'lock_enabled';
const TIMEOUT_KEY = 'lock_timeout';
const PRIVACY_KEY = 'lock_privacy';

export const LOCK_TIMEOUTS: { value: number; label: string }[] = [
  { value: -1, label: 'Al abrir' },
  { value: 0, label: 'Inmediato' },
  { value: 30, label: '30 s' },
  { value: 60, label: '1 min' },
  { value: 300, label: '5 min' },
];
const DEFAULT_TIMEOUT = 60;

type LockState = {
  enabled: boolean;
  timeout: number; // segundos; -1 = solo al abrir la app desde cero
  privacy: boolean; // oculta apps recientes y bloquea capturas (FLAG_SECURE)
  locked: boolean;
  opened: boolean; // false mientras el arranque en frío sigue bloqueado: no se dibuja nada de la app hasta desbloquear
  failed: boolean; // el último intento de desbloqueo no se completó
  prompt: number; // sube cada vez que hay que lanzar el prompt automático
};

let state: LockState = { enabled: false, timeout: DEFAULT_TIMEOUT, privacy: true, locked: false, opened: false, failed: false, prompt: 0 };
const listeners = new Set<() => void>();

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
function set(patch: Partial<LockState>) {
  state = { ...state, ...patch };
  listeners.forEach((cb) => cb());
}
export const useLock = () => useSyncExternalStore(subscribe, () => state);

// Banderas efímeras (no son estado de pantalla).
let authenticating = false; // el prompt del sistema está abierto
let suppress = false; // withoutLock: hay una pantalla del sistema abierta a propósito
let backgroundAt: number | null = null; // null = esa salida a segundo plano no cuenta
const nowMs = () => Date.now();

// --- Autenticación -------------------------------------------------------------------------------------------------
export type AuthResult = 'ok' | 'cancel' | 'error';
const CANCELLED = ['user_cancel', 'system_cancel', 'app_cancel', 'user_fallback'];

// Nunca lanza. Permite el respaldo con la credencial del teléfono (PIN/patrón/contraseña).
export async function authenticate(): Promise<AuthResult> {
  authenticating = true;
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Desbloquear Kipu',
      cancelLabel: 'Cancelar',
      disableDeviceFallback: false,
    });
    if (r.success) return 'ok';
    return CANCELLED.includes(r.error) ? 'cancel' : 'error';
  } catch {
    return 'error';
  } finally {
    authenticating = false;
  }
}

// ¿Hay con qué autenticar? Basta un bloqueo de pantalla seguro (PIN/patrón/contraseña), con o sin huella.
export async function canEnable() {
  try {
    return (await LocalAuthentication.getEnrolledLevelAsync()) >= LocalAuthentication.SecurityLevel.SECRET;
  } catch {
    return false;
  }
}

// Con bloqueo y privacidad activos: sin capturas y miniatura en blanco en «apps recientes».
function applyPrivacy() {
  const on = state.enabled && state.privacy;
  (on ? ScreenCapture.preventScreenCaptureAsync() : ScreenCapture.allowScreenCaptureAsync()).catch(() => {
    // ponytail: si el sistema no deja cambiar la protección, la app sigue; no vale la pena avisar.
  });
}

// Lo usa la pantalla de bloqueo (automático al aparecer y botón «Desbloquear»).
export async function promptUnlock() {
  if (!state.locked || authenticating) return;
  set({ failed: false });
  const r = await authenticate();
  if (r === 'ok') set({ locked: false, opened: true, failed: false });
  else set({ failed: true });
}

// Rodea con esto una pantalla del sistema (selector de archivos, compartir, permisos): mandan la app a segundo plano
// y al volver no debe bloquearse. La decisión se toma al salir (backgroundAt = null), así no importa el orden de los eventos.
// ponytail: sin temporizador de respaldo; el finally siempre limpia la bandera.
export async function withoutLock<T>(fn: () => Promise<T>) {
  suppress = true;
  try {
    return await fn();
  } finally {
    suppress = false;
  }
}

function onAppState(next: AppStateStatus) {
  if (next === 'background') {
    backgroundAt = suppress || authenticating ? null : nowMs();
    // «Inmediato»: se bloquea ya al salir, para que al volver no se vea ni un instante el contenido.
    if (shouldLock({ enabled: state.enabled, timeoutSeconds: state.timeout, backgroundAt, now: backgroundAt ?? 0, suppress, authenticating })) {
      set({ locked: true, failed: false });
    }
  } else if (next === 'active') {
    const away = backgroundAt !== null;
    if (shouldLock({ enabled: state.enabled, timeoutSeconds: state.timeout, backgroundAt, now: nowMs(), suppress, authenticating })) {
      set({ locked: true, failed: false });
    }
    if (state.locked && away) set({ prompt: state.prompt + 1 });
    backgroundAt = null;
    suppress = false;
  }
}

// --- Arranque ------------------------------------------------------------------------------------------------------
let started = false;

// Se llama una vez desde ThemeGate, antes de pintar: si el bloqueo estaba activo, la app arranca bloqueada.
export async function loadLock(db: SQLiteDatabase) {
  try {
    const savedTimeout = await getSetting(db, TIMEOUT_KEY);
    const timeout = savedTimeout === null ? NaN : Number(savedTimeout);
    let enabled = (await getSetting(db, ENABLED_KEY)) === '1';
    if (enabled && !(await canEnable())) {
      // El teléfono ya no tiene bloqueo de pantalla: se quita el de Kipu para no dejar al usuario fuera.
      enabled = false;
      await setSetting(db, ENABLED_KEY, '0');
      showAlert(
        'Bloqueo desactivado',
        'Tu teléfono ya no tiene un bloqueo de pantalla, así que Kipu quitó su bloqueo. Puedes volver a activarlo en Ajustes, sección Seguridad.',
      );
    }
    set({
      enabled,
      timeout: LOCK_TIMEOUTS.some((t) => t.value === timeout) ? timeout : DEFAULT_TIMEOUT,
      privacy: (await getSetting(db, PRIVACY_KEY)) !== '0',
      locked: enabled,
      opened: !enabled,
      prompt: enabled ? 1 : 0,
    });
    applyPrivacy();
  } catch {
    // ponytail: sin ajustes legibles la app abre sin bloqueo (igual que el tema); la base rota ya la haría inservible.
    set({ opened: true });
  }
  if (!started) {
    started = true;
    AppState.addEventListener('change', onAppState);
  }
}

// --- Funciones para Ajustes ------------------------------------------------------------------------------------------
const failAlert = () => showAlert('No se pudo verificar tu identidad', 'Intenta de nuevo.');

export async function enableLock(db: SQLiteDatabase) {
  if (authenticating) return;
  if (!(await canEnable())) {
    showAlert('Sin bloqueo de pantalla', 'Configura un bloqueo de pantalla (huella, PIN o patrón) en tu teléfono para proteger Kipu.');
    return;
  }
  const r = await authenticate();
  if (r !== 'ok') {
    if (r === 'error') failAlert();
    return;
  }
  try {
    await setSetting(db, ENABLED_KEY, '1');
    if ((await getSetting(db, TIMEOUT_KEY)) === null) await setSetting(db, TIMEOUT_KEY, String(DEFAULT_TIMEOUT));
    if ((await getSetting(db, PRIVACY_KEY)) === null) await setSetting(db, PRIVACY_KEY, '1');
    set({ enabled: true });
    applyPrivacy();
  } catch (e) {
    console.warn('enableLock', e);
    showAlert('No se pudo activar', 'Intenta de nuevo.');
  }
}

export async function disableLock(db: SQLiteDatabase) {
  if (authenticating) return;
  const r = await authenticate();
  if (r !== 'ok') {
    if (r === 'error') failAlert();
    return;
  }
  try {
    await setSetting(db, ENABLED_KEY, '0');
    set({ enabled: false, locked: false });
    applyPrivacy();
  } catch (e) {
    console.warn('disableLock', e);
    showAlert('No se pudo desactivar', 'Intenta de nuevo.');
  }
}

export async function setTimeoutSeconds(db: SQLiteDatabase, seconds: number) {
  await setSetting(db, TIMEOUT_KEY, String(seconds));
  set({ timeout: seconds });
}

export async function setPrivacy(db: SQLiteDatabase, on: boolean) {
  await setSetting(db, PRIVACY_KEY, on ? '1' : '0');
  set({ privacy: on });
  applyPrivacy();
}
