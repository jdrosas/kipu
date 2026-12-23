import { useSyncExternalStore } from 'react';

// Cola de diálogos propios (reemplazo de Alert.alert y de los selectores de fecha del sistema). Almacén mínimo a
// nivel de módulo, igual que el de theme.ts: se puede llamar desde cualquier parte, tenga o no pantalla montada.
// El componente <DialogHost/> (raíz) muestra siempre el primero de la cola; los demás esperan su turno.

export type AlertButton = { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void };
export type DateRange = { start: string; end: string }; // 'AAAA-MM-DD', ambos inclusivos

export type DialogItem = { id: number } & (
  | { kind: 'alert'; title: string; message?: string; buttons: AlertButton[] }
  | { kind: 'date'; initial: string; resolve: (v: string | null) => void }
  | { kind: 'range'; initial?: DateRange; resolve: (v: DateRange | null) => void }
  | { kind: 'amount'; initial: number; resolve: (v: number | null) => void }
);

let queue: DialogItem[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const emit = () => listeners.forEach((cb) => cb());

const push = (item: DialogItem) => {
  queue = [...queue, item];
  emit();
};

export const useDialog = () => useSyncExternalStore(subscribe, () => queue[0] ?? null);

// Lo llama el host al terminar de cerrar el diálogo visible.
export function dismissDialog() {
  queue = queue.slice(1);
  emit();
}

// Misma firma que Alert.alert; sin botones muestra un «Aceptar».
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  push({ id: ++nextId, kind: 'alert', title, message, buttons: buttons?.length ? buttons : [{ text: 'Aceptar' }] });
}

// Calendario de un solo día. Devuelve 'AAAA-MM-DD' o null si se cancela.
export const pickDate = (initial: string) =>
  new Promise<string | null>((resolve) => push({ id: ++nextId, kind: 'date', initial, resolve }));

// Calendario de rango. Devuelve {start, end} (inclusivos) o null si se cancela. Sin `initial` parte del mes actual.
export const pickRange = (initial?: DateRange) =>
  new Promise<DateRange | null>((resolve) => push({ id: ++nextId, kind: 'range', initial, resolve }));

// Calculadora de monto (hoja inferior). Devuelve el monto entero en pesos (> 0) o null si se cancela.
// Un doble toque no apila una segunda hoja: la segunda llamada resuelve null mientras haya una pendiente.
export const pickAmount = (initial?: number | null) =>
  queue.some((d) => d.kind === 'amount')
    ? Promise.resolve<number | null>(null)
    : new Promise<number | null>((resolve) => push({ id: ++nextId, kind: 'amount', initial: initial && initial > 0 ? initial : 0, resolve }));
