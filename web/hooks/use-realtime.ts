"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import type { RealtimeEvent } from "@/lib/types";

export function useRealtime(
  onEvent: (event: RealtimeEvent) => void,
  enabled = true,
  tokenOverride?: string | null,
  onDisconnect?: () => void,
) {
  const { token: staffToken } = useAuth();
  const token = tokenOverride === undefined ? staffToken : tokenOverride;
  const handlerRef = useRef(onEvent);
  const disconnectRef = useRef(onDisconnect);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    disconnectRef.current = onDisconnect;
  }, [onDisconnect]);

  useEffect(() => {
    if (!enabled || !token) {
      setConnected(false);
      return;
    }
    const base = (process.env.NEXT_PUBLIC_WS_URL ?? "").replace(/\/$/, "");
    if (!base) {
      setConnected(false);
      return;
    }

    let stopped = false;
    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const connect = () => {
      if (stopped) return;
      const endpoint = base.endsWith("/ws") ? base : `${base}/ws`;
      socket = new WebSocket(`${endpoint}?token=${encodeURIComponent(token)}`);

      socket.onopen = () => {
        attempt = 0;
        setConnected(true);
      };

      socket.onmessage = (messageEvent) => {
        try {
          const parsed = JSON.parse(messageEvent.data as string) as RealtimeEvent;
          if (parsed && typeof parsed.type === "string") handlerRef.current(parsed);
        } catch {
          // Ignore non-JSON frames such as heartbeats.
        }
      };

      socket.onclose = () => {
        setConnected(false);
        if (stopped) return;
        disconnectRef.current?.();
        const delay = Math.min(30000, 1000 * 2 ** attempt) + Math.random() * 300;
        attempt += 1;
        retryTimer = setTimeout(connect, delay);
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      stopped = true;
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
      setConnected(false);
    };
  }, [token, enabled]);

  return connected;
}
