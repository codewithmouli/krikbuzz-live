
import { useEffect, useState } from "react";

function useLiveMatch(matchId) {
  const [latestBall, setLatestBall] = useState(null);
  const [latestChatMessage, setLatestChatMessage] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState("connecting");

  useEffect(() => {
    if (!matchId) return;

    // Connect to the backend WebSocket server
    const socket = new WebSocket(
      `ws://localhost:5000/ws?matchId=${encodeURIComponent(matchId)}&since=0`
    );

    socket.onopen = () => {
      setConnectionStatus("connected");
      console.log("Connected to live match:", matchId);
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "ball") {
        setLatestBall(data);
      }

      if (data.type === "chat") {
        setLatestChatMessage(data.message);
      }
    };

    socket.onerror = (error) => {
      console.error("WebSocket error:", error);
      setConnectionStatus("error");
    };

    socket.onclose = () => {
      setConnectionStatus("disconnected");
    };

    return () => {
      socket.close();
    };
  }, [matchId]);

  return {
    latestBall,
    latestChatMessage,
    connectionStatus
  };
}

export default useLiveMatch;