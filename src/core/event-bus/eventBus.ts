type EventMap = {
  'attendance:updated': { classId: string; dateJalali: string };
  'student:deleted': { studentId: string; classId: string };
  'class:deleted': { classId: string };
  'data:restored': { mode: 'merge' | 'replace' };
};

type Listener<T> = (payload: T) => void;

class TypedEventBus {
  private listeners: Map<keyof EventMap, Set<Listener<unknown>>> = new Map();

  on<K extends keyof EventMap>(event: K, listener: Listener<EventMap[K]>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener as Listener<unknown>);
    return () => {
      this.listeners.get(event)?.delete(listener as Listener<unknown>);
    };
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    this.listeners.get(event)?.forEach((fn) => {
      try {
        fn(payload);
      } catch (err) {
        console.error('EventBus error:', err);
      }
    });
  }
}

export const eventBus = new TypedEventBus();
