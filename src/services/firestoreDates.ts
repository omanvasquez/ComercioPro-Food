import { Timestamp } from 'firebase/firestore';

/**
 * Convierte cualquier valor de fecha de Firestore (Timestamp, objeto serializado o number)
 * a milisegundos epoch para uso en UI y localStorage.
 */
export function toMillis(val: unknown): number | undefined {
  if (val === null || val === undefined) return undefined;
  if (typeof val === 'number') return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null) {
    const maybeTs = val as { seconds?: number; nanoseconds?: number; toMillis?: () => number };
    if (typeof maybeTs.toMillis === 'function') return maybeTs.toMillis();
    if (typeof maybeTs.seconds === 'number') {
      return maybeTs.seconds * 1000 + Math.floor((maybeTs.nanoseconds || 0) / 1_000_000);
    }
  }
  return undefined;
}

/**
 * Convierte milisegundos epoch a Firestore Timestamp (requerido por firestore.rules).
 */
export function toTimestamp(ms?: number | null): Timestamp | null {
  if (ms === null || ms === undefined) return null;
  return Timestamp.fromMillis(ms);
}

export function nowTimestamp(): Timestamp {
  return Timestamp.now();
}
