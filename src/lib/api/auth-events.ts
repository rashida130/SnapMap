// Tiny event emitter: the data layer calls `emitAuthChange()` after a profile
// change so `useCurrentUser` refetches. Shared by the real and mock implementations.
type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeAuthChange(cb: Listener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function emitAuthChange(): void {
  // Defer so callers finish their own work first (and never run inside a Supabase auth callback).
  setTimeout(() => listeners.forEach((cb) => cb()), 0);
}
