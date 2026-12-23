// Decisión pura del bloqueo (sin React ni librerías nativas, para poder probarla suelta).
// timeoutSeconds: -1 = solo al abrir la app desde cero (nunca re-bloquea al volver), 0 = inmediato, N = tras N segundos.
// backgroundAt: instante (ms) en que la app pasó a segundo plano; null si esa salida no cuenta (pantalla del sistema o prompt).
export type LockCheck = {
  enabled: boolean;
  timeoutSeconds: number;
  backgroundAt: number | null;
  now: number;
  suppress: boolean; // withoutLock: selector de archivos, compartir, permisos…
  authenticating: boolean; // el propio prompt de huella/PIN
};

export function shouldLock({ enabled, timeoutSeconds, backgroundAt, now, suppress, authenticating }: LockCheck) {
  if (!enabled || suppress || authenticating || backgroundAt === null || timeoutSeconds < 0) return false;
  return now - backgroundAt >= timeoutSeconds * 1000;
}
