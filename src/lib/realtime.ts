type EventHandler = (payload: Record<string, unknown>) => void;

class RealtimeClient {
  private ws: WebSocket | null = null;
  private rooms = new Set<string>();
  private handlers = new Map<string, Set<EventHandler>>();
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private intentionalClose = false;

  connect() {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.intentionalClose = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        for (const room of this.rooms) {
          socket.send(JSON.stringify({ type: 'subscribe', room }));
        }
        if (this.pingTimer) window.clearInterval(this.pingTimer);
        this.pingTimer = window.setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25_000);
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data)) as Record<string, unknown>;
          const eventType = typeof data.type === 'string' ? data.type : '';
          const set = this.handlers.get(eventType);
          if (set) {
            for (const fn of set) fn(data);
          }
        } catch {
          // Ignore malformed server payload
        }
      };

      socket.onclose = () => {
        if (this.pingTimer) {
          window.clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (!this.intentionalClose && !this.reconnectTimer) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
          }, 3000);
        }
      };

      socket.onerror = () => {
        // Silent reconnect handles transient proxy resets
      };
    } catch {
      // Fail gracefully without crashing UI
    }
  }

  subscribeRoom(room: string) {
    this.rooms.add(room);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'subscribe', room }));
    } else {
      this.connect();
    }
  }

  unsubscribeRoom(room: string) {
    this.rooms.delete(room);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'unsubscribe', room }));
    }
  }

  on(eventType: string, handler: EventHandler): () => void {
    let set = this.handlers.get(eventType);
    if (!set) {
      set = new Set();
      this.handlers.set(eventType, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  emit(payload: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  close() {
    this.intentionalClose = true;
    if (this.pingTimer) window.clearInterval(this.pingTimer);
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }
}

export const realtime = new RealtimeClient();
