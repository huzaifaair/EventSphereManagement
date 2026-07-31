import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { API_URL } from "../lib/api.js";

const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");
const refreshEvents = ["event:update", "schedule:update", "booth:update", "application:update", "message:new"];

export function useRealtime(userId, onRefresh) {
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;

  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
    if (userId) socket.emit("user:join", userId);

    const refresh = () => refreshRef.current?.();
    refreshEvents.forEach((eventName) => socket.on(eventName, refresh));

    return () => {
      refreshEvents.forEach((eventName) => socket.off(eventName, refresh));
      socket.disconnect();
    };
  }, [userId]);
}
