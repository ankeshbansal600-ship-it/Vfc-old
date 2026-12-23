export type RealtimeEventType =
  | "order_created"
  | "order_updated"
  | "catalog_updated"
  | "settings_updated"
  | "banner_updated"
  | "notification_created";

export interface RealtimePayload {
  type: RealtimeEventType;
  orderId?: number;
  orderNumber?: string;
  status?: string;
  customerMobile?: string;
  userId?: number | null;
  timestamp: number;
  summary?: string;
}

type Listener = (payload: RealtimePayload) => void;

const globalForEvents = globalThis as typeof globalThis & {
  __vfcListeners?: Set<Listener>;
};

const listeners = globalForEvents.__vfcListeners ?? new Set<Listener>();
globalForEvents.__vfcListeners = listeners;

export function broadcastRealtimeEvent(
  event: Omit<RealtimePayload, "timestamp">
): void {
  const payload: RealtimePayload = {
    ...event,
    timestamp: Date.now(),
  };
  for (const listener of listeners) {
    try {
      listener(payload);
    } catch {
      // ignore closed stream listener errors
    }
  }
}

export function subscribeRealtimeEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
