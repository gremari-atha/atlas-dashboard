import { useCallback, useEffect, useRef, useState } from "react";
import { API_URL } from "@/constants/api-url.cont";
import { getStoredTenant } from "@/lib/api-client";

type WebSocketListener = (data: unknown) => void;

interface SubscribeOptions {
  serverSubscription?: boolean;
  onError?: (message: string) => void;
}

interface ListenerRegistration {
  callback: WebSocketListener;
  serverSubscription: boolean;
  onError?: (message: string) => void;
}

export function useWebSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const ws = useRef<WebSocket | null>(null);
  const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldReconnect = useRef(false);
  const listeners = useRef<Map<string, Set<ListenerRegistration>>>(new Map());
  const pendingSubscriptionAcks = useRef<
    Map<
      string,
      {
        eventName: string;
        operation: "subscribe" | "unsubscribe";
        onError?: (message: string) => void;
      }
    >
  >(new Map());

  const sendSubscriptionRequest = useCallback(
    (
      socket: WebSocket,
      operation: "subscribe" | "unsubscribe",
      eventName: string,
      onError?: (message: string) => void,
    ) => {
      const requestId = crypto.randomUUID();
      pendingSubscriptionAcks.current.set(requestId, {
        eventName,
        operation,
        onError,
      });
      try {
        socket.send(
          JSON.stringify({
            event: `${operation}-event`,
            data: { eventName, requestId },
          }),
        );
      } catch (error) {
        pendingSubscriptionAcks.current.delete(requestId);
        const message =
          error instanceof Error
            ? error.message
            : `Failed to ${operation} ${eventName}`;
        console.error(`[WS Client] ${message}`);
        onError?.(message);
      }
    },
    [],
  );

  const connect = useCallback(() => {
    if (ws.current) return;

    const tenant = getStoredTenant();
    if (!tenant) return;

    // Convert http(s) to ws(s)
    const wsUrl = new URL(API_URL);
    wsUrl.protocol = wsUrl.protocol === "https:" ? "wss:" : "ws:";
    wsUrl.pathname = "/ws";
    wsUrl.searchParams.set("token", tenant.accessToken);
    wsUrl.searchParams.set("connection_type", "CLIENT");
    wsUrl.searchParams.set("connection_name", "dashboard");

    const socket = new WebSocket(wsUrl.toString());
    ws.current = socket;

    socket.onopen = () => {
      // Re-subscribe all active listeners on the server
      for (const [eventName, registrations] of listeners.current) {
        const registration = Array.from(registrations).find(
          ({ serverSubscription }) => serverSubscription,
        );
        if (registration) {
          sendSubscriptionRequest(
            socket,
            "subscribe",
            eventName,
            registration.onError,
          );
        }
      }
    };

    socket.onmessage = (event) => {
      if (socket !== ws.current) return;
      try {
        const rawData = event.data;
        if (typeof rawData !== "string") return;

        // Split messages by newline in case Go's writePump batched multiple events
        const lines = rawData.split("\n").filter((line) => line.trim() !== "");
        for (const line of lines) {
          const message = JSON.parse(line);
          let { event: eventName, data } = message;

          if (eventName === "connected") {
            setIsConnected(true);
          }

          if (
            (eventName === "subscribe-event-ack" ||
              eventName === "unsubscribe-event-ack") &&
            data &&
            typeof data === "object"
          ) {
            const requestId = "requestId" in data ? data.requestId : undefined;
            const pending =
              typeof requestId === "string"
                ? pendingSubscriptionAcks.current.get(requestId)
                : undefined;
            if (pending) {
              pendingSubscriptionAcks.current.delete(requestId);
              if ("status" in data && data.status === "error") {
                const message =
                  "message" in data && typeof data.message === "string"
                    ? data.message
                    : `Failed to ${pending.operation} ${pending.eventName}`;
                console.error(
                  `[WS Client] ${pending.operation} failed for ${pending.eventName}: ${message}`,
                );
                pending.onError?.(message);
              }
            }
          }

          // Extract real event name and data if wrapped by Go hub's BroadcastEvent
          if (
            eventName === "event" &&
            data &&
            typeof data === "object" &&
            "eventName" in data &&
            "payload" in data
          ) {
            eventName = data.eventName;
            data = data.payload;
          }

          // Notify subscribers
          const set = listeners.current.get(eventName);
          if (set) {
            for (const { callback } of set) {
              callback(data);
            }
          }
        }
      } catch (err) {
        console.error("[WS Client] Error in onmessage:", err);
      }
    };

    socket.onclose = () => {
      if (socket !== ws.current) return;
      setIsConnected(false);
      ws.current = null;
      pendingSubscriptionAcks.current.clear();
      if (shouldReconnect.current) {
        reconnectTimeout.current = setTimeout(connect, 3000);
      }
    };

    socket.onerror = () => {
      socket.close();
    };
  }, [sendSubscriptionRequest]);

  useEffect(() => {
    shouldReconnect.current = true;
    connect();
    return () => {
      shouldReconnect.current = false;
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
        reconnectTimeout.current = null;
      }
      const socket = ws.current;
      ws.current = null;
      if (socket) {
        socket.close();
      }
      pendingSubscriptionAcks.current.clear();
      setIsConnected(false);
    };
  }, [connect]);

  const subscribe = useCallback(
    <T>(
      event: string,
      callback: (data: T) => void,
      options: SubscribeOptions = {},
    ) => {
      const serverSubscription = options.serverSubscription !== false;
      if (!listeners.current.has(event)) {
        listeners.current.set(event, new Set());
      }
      const set = listeners.current.get(event);
      const hadServerSubscription =
        set !== undefined &&
        Array.from(set).some((registration) => registration.serverSubscription);
      const registration: ListenerRegistration = {
        callback: (data) => callback(data as T),
        serverSubscription,
        onError: options.onError,
      };
      if (set) {
        set.add(registration);
      }

      if (
        serverSubscription &&
        !hadServerSubscription &&
        ws.current &&
        ws.current.readyState === WebSocket.OPEN
      ) {
        sendSubscriptionRequest(
          ws.current,
          "subscribe",
          event,
          options.onError,
        );
      }

      // Return unsubscribe function
      return () => {
        const set = listeners.current.get(event);
        if (set) {
          set.delete(registration);
          if (set.size === 0) {
            listeners.current.delete(event);
          }
          const hasServerSubscription = Array.from(set).some(
            (item) => item.serverSubscription,
          );
          if (
            serverSubscription &&
            !hasServerSubscription &&
            ws.current &&
            ws.current.readyState === WebSocket.OPEN
          ) {
            sendSubscriptionRequest(
              ws.current,
              "unsubscribe",
              event,
              options.onError,
            );
          }
        }
      };
    },
    [sendSubscriptionRequest],
  );

  const send = useCallback((event: string, data: unknown) => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      try {
        ws.current.send(JSON.stringify({ event, data }));
        return true;
      } catch (error) {
        console.error(`[WS Client] Failed to send ${event}:`, error);
      }
    }
    return false;
  }, []);

  return { isConnected, subscribe, send };
}
