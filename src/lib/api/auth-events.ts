
type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeAuthChange(cb: Listener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function emitAuthChange(): void {
 
  setTimeout(() => listeners.forEach((cb) => cb()), 0);
}
