
const { WebSocketServer, WebSocket } = require("ws");
const prisma = require("../config/database");

// Store connected fans separately for each match
const clientsByMatch = new Map();

// Create a WebSocket server without its own HTTP server
const wss = new WebSocketServer({
  noServer: true
});

// Send one message to a connected fan
function sendMessage(client, data) {
  if (client.readyState === WebSocket.OPEN) {
    client.send(JSON.stringify(data));
  }
}

// Remove a disconnected fan from the match
function removeClient(matchId, client) {
  const clients = clientsByMatch.get(matchId);

  if (!clients) {
    return;
  }

  clients.delete(client);

  if (clients.size === 0) {
    clientsByMatch.delete(matchId);
  }
}

// Broadcast a new ball to all fans watching the match
function broadcastBall(ball) {
  const clients = clientsByMatch.get(ball.matchId);

  if (!clients) {
    return;
  }

  for (const client of clients) {
    if (client.readyState !== WebSocket.OPEN) {
      removeClient(ball.matchId, client);
      continue;
    }

    // Queue balls while replay is running
    if (client.isReplaying) {
      client.pendingBalls.push(ball);
    } else {
      sendMessage(client, {
        type: "ball",
        ...ball
      });
    }
  }
}

// Broadcast an approved chat message to connected fans
function broadcastChatMessage(chatMessage) {
  const clients = clientsByMatch.get(chatMessage.matchId);

  if (!clients) {
    return;
  }

  for (const client of clients) {
    if (client.readyState !== WebSocket.OPEN) {
      removeClient(chatMessage.matchId, client);
      continue;
    }

    sendMessage(client, {
      type: "chat",
      message: chatMessage
    });
  }
}

// Handle a new WebSocket connection
wss.on("connection", async (ws, request, matchId, since) => {

  // Register the fan before loading replay data
  if (!clientsByMatch.has(matchId)) {
    clientsByMatch.set(matchId, new Set());
  }

  const clients = clientsByMatch.get(matchId);
  clients.add(ws);

  // Queue live balls while replay is running
  ws.isReplaying = true;
  ws.pendingBalls = [];

  // Clean up disconnected connections
  ws.on("close", () => {
    removeClient(matchId, ws);
  });

  ws.on("error", (error) => {
    console.error("WebSocket client error:", error.message);
    removeClient(matchId, ws);
  });

  try {
    // Retrieve missed balls in sequence order
    const missedBalls = await prisma.ball.findMany({
      where: {
        matchId,
        seq: {
          gt: since
        }
      },
      orderBy: {
        seq: "asc"
      }
    });

    let lastSeq = since;

    // Send missed balls first
    for (const ball of missedBalls) {
      sendMessage(ws, {
        type: "ball",
        ...ball
      });

      lastSeq = Math.max(lastSeq, ball.seq);
    }

    // Send balls received while replay was running
    ws.pendingBalls.sort((a, b) => a.seq - b.seq);

    for (const ball of ws.pendingBalls) {
      if (ball.seq > lastSeq) {
        sendMessage(ws, {
          type: "ball",
          ...ball
        });

        lastSeq = ball.seq;
      }
    }

    ws.pendingBalls = [];
    ws.isReplaying = false;

  } catch (error) {
    console.error("WebSocket replay error:", error);

    sendMessage(ws, {
      type: "error",
      message: "Unable to retrieve missed balls."
    });

    ws.close();
  }
});

// Attach WebSocket handling to the HTTP server
function attachWebSocketServer(server) {
  server.on("upgrade", async (request, socket, head) => {
    try {
      const url = new URL(request.url, "http://localhost");

      if (url.pathname !== "/ws") {
        socket.destroy();
        return;
      }

      const matchId = url.searchParams.get("matchId");
      const sinceValue = url.searchParams.get("since") || "0";
      const since = Number(sinceValue);

      // Validate match ID and sequence number
      if (
        !matchId ||
        !Number.isSafeInteger(since) ||
        since < 0
      ) {
        socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
        socket.destroy();
        return;
      }

      // Check whether the match exists
      const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true }
      });

      if (!match) {
        socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
        socket.destroy();
        return;
      }

      // Upgrade HTTP connection to WebSocket
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request, matchId, since);
      });

    } catch (error) {
      console.error("WebSocket connection error:", error);
      socket.destroy();
    }
  });
}

module.exports = {
  attachWebSocketServer,
  broadcastBall,
  broadcastChatMessage
};
