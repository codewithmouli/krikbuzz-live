
const { WebSocketServer, WebSocket } = require("ws");
const prisma = require("../config/database");

const clientsByMatch = new Map();

const wss = new WebSocketServer({
  noServer: true
});

function sendMessage(client, data) {
  if (client.readyState === WebSocket.OPEN) {
    client.send(JSON.stringify(data));
  }
}

function removeClient(matchId, client) {
  const clients = clientsByMatch.get(matchId);

  if (!clients) return;

  clients.delete(client);

  if (clients.size === 0) {
    clientsByMatch.delete(matchId);
  }
}

function broadcastBall(ball) {
  const clients = clientsByMatch.get(ball.matchId);

  if (!clients) return;

  for (const client of clients) {
    if (client.readyState !== WebSocket.OPEN) {
      removeClient(ball.matchId, client);
      continue;
    }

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

function broadcastMatchState(match) {
  const clients = clientsByMatch.get(match.id);

  if (!clients) return;

  const message = {
    type: "match_state",
    match: {
      id: match.id,
      title: match.title,
      status: match.status,
      phase: match.phase,
      cycleNumber: match.cycleNumber,
      currentInnings: match.currentInnings,
      totalRuns: match.totalRuns,
      wickets: match.wickets,
      legalBalls: match.legalBalls,
      firstInningsRuns: match.firstInningsRuns,
      firstInningsWickets: match.firstInningsWickets,
      firstInningsLegalBalls: match.firstInningsLegalBalls,
      target: match.target,
      result: match.result
    }
  };

  for (const client of clients) {
    if (client.readyState !== WebSocket.OPEN) {
      removeClient(match.id, client);
      continue;
    }

    if (client.isReplaying) {
      client.pendingMatchState = message;
    } else {
      sendMessage(client, message);
    }
  }
}

function broadcastChatMessage(chatMessage) {
  const clients = clientsByMatch.get(chatMessage.matchId);

  if (!clients) return;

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

wss.on("connection", async (ws, request, matchId, since) => {
  if (!clientsByMatch.has(matchId)) {
    clientsByMatch.set(matchId, new Set());
  }

  clientsByMatch.get(matchId).add(ws);

  ws.isReplaying = true;
  ws.pendingBalls = [];
  ws.pendingMatchState = null;

  ws.on("close", () => {
    removeClient(matchId, ws);
  });

  ws.on("error", (error) => {
    console.error("WebSocket client error:", error.message);
    removeClient(matchId, ws);
  });

  try {
    let lastSeq = since;

    // Repeat replay until no new deliveries are waiting.
    // This prevents missing balls that arrive during replay.
    while (ws.readyState === WebSocket.OPEN) {
      const missedBalls = await prisma.ball.findMany({
        where: {
          matchId,
          seq: {
            gt: lastSeq
          }
        },
        orderBy: {
          seq: "asc"
        }
      });

      for (const ball of missedBalls) {
        if (ws.readyState !== WebSocket.OPEN) break;

        if (ball.seq > lastSeq) {
          sendMessage(ws, {
            type: "ball",
            ...ball
          });

          lastSeq = ball.seq;
        }
      }

      // Include deliveries broadcast while the database query ran.
      const pendingBalls = ws.pendingBalls
        .filter((ball) => ball.seq > lastSeq)
        .sort((a, b) => a.seq - b.seq);

      ws.pendingBalls = [];

      for (const ball of pendingBalls) {
        if (ws.readyState !== WebSocket.OPEN) break;

        if (ball.seq > lastSeq) {
          sendMessage(ws, {
            type: "ball",
            ...ball
          });

          lastSeq = ball.seq;
        }
      }

      // Check whether another delivery arrived during this pass.
      if (ws.pendingBalls.length === 0) {
        break;
      }
    }

    if (ws.readyState !== WebSocket.OPEN) return;

    // Send the latest match state after replay.
    const currentMatch = await prisma.match.findUnique({
      where: { id: matchId }
    });

    if (ws.readyState !== WebSocket.OPEN) return;

    if (currentMatch) {
      sendMessage(ws, {
        type: "match_state",
        match: currentMatch
      });
    }

    // Keep replay mode active until the state has been sent.
    // Deliveries arriving after this point are sent normally.
    ws.isReplaying = false;
    ws.pendingMatchState = null;

    // Flush any final deliveries queued during the state query.
    const finalPendingBalls = ws.pendingBalls
      .filter((ball) => ball.seq > lastSeq)
      .sort((a, b) => a.seq - b.seq);

    ws.pendingBalls = [];

    for (const ball of finalPendingBalls) {
      if (ball.seq > lastSeq && ws.readyState === WebSocket.OPEN) {
        sendMessage(ws, {
          type: "ball",
          ...ball
        });

        lastSeq = ball.seq;
      }
    }

  } catch (error) {
    console.error("WebSocket replay error:", error);

    sendMessage(ws, {
      type: "error",
      message: "Unable to retrieve missed balls."
    });

    ws.close();
  }
});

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

      if (
        !matchId ||
        !Number.isSafeInteger(since) ||
        since < 0
      ) {
        socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
        socket.destroy();
        return;
      }

      const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true }
      });

      if (!match) {
        socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
        socket.destroy();
        return;
      }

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
  broadcastChatMessage,
  broadcastMatchState
};
