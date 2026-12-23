
import { useEffect, useState } from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const WS_BASE_URL =
  import.meta.env.VITE_WS_URL ||
  API_BASE_URL.replace(/^http/, "ws").replace(/\/api\/?$/, "") + "/ws";

export default function useLiveMatch(matchId) {
  const [latestBall, setLatestBall] = useState(null);
  const [latestChatMessage, setLatestChatMessage] = useState(null);
  const [matchState, setMatchState] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");

  useEffect(() => {
    if (!matchId) return;

    let socket = null;
    let reconnectTimer = null;
    let reconnectAttempts = 0;
    let shouldReconnect = true;

    let lastSeq = 0;

    setLatestBall(null);
    setLatestChatMessage(null);
    setMatchState(null);
    setConnectionStatus("connecting");

    function connect() {
      if (!shouldReconnect) return;

      try {
        const wsUrl = new URL(WS_BASE_URL);

        wsUrl.searchParams.set("matchId", matchId);
        wsUrl.searchParams.set("since", String(lastSeq));

        socket = new WebSocket(wsUrl.toString());
      } catch (error) {
        console.error("WebSocket connection error:", error);
        setConnectionStatus("error");
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        reconnectAttempts = 0;
        setConnectionStatus("connected");

        console.log("Connected to live match:", matchId);
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.type === "ball") {
            if (
              !Number.isInteger(data.seq) ||
              data.seq <= lastSeq
            ) {
              return;
            }

            lastSeq = data.seq;
            setLatestBall(data);
            return;
          }

          if (data.type === "chat") {
            setLatestChatMessage(data.message);
            return;
          }

          if (data.type === "match_state") {
            setMatchState(data.match);
            return;
          }
        } catch (error) {
          console.error("Invalid WebSocket message:", error);
        }
      };

      socket.onerror = (error) => {
        console.error("WebSocket error:", error);
        setConnectionStatus("error");
      };

      socket.onclose = () => {
        if (!shouldReconnect) return;

        setConnectionStatus("disconnected");
        scheduleReconnect();
      };
    }

    function scheduleReconnect() {
      if (!shouldReconnect || reconnectTimer) return;

      reconnectAttempts += 1;

      const delay = Math.min(
        1000 * Math.pow(2, reconnectAttempts - 1),
        10000
      );

      console.log(
        `Reconnecting in ${delay / 1000} seconds...`
      );

      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    }

    connect();

    return () => {
      shouldReconnect = false;

      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }

      if (socket) {
        socket.onclose = null;
        socket.close();
      }
    };
  }, [matchId]);

  return {
    latestBall,
    latestChatMessage,
    matchState,
    connectionStatus
  };
}