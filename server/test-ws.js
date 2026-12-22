const WebSocket = require("ws");

const totalClients = 50;
let connected = 0;
let failed = 0;
let settled = 0;
let finished = false;

const clients = [];

function finish(timedOut = false) {
  if (finished) return;

  finished = true;

  if (timedOut) {
    failed += totalClients - settled;
  }

  console.log("\n===== WebSocket Connection Test =====");
  console.log("Total clients:", totalClients);
  console.log("Connected successfully:", connected);
  console.log("Failed:", failed);

  clients.forEach((client) => {
    if (
      client.readyState === WebSocket.OPEN ||
      client.readyState === WebSocket.CONNECTING
    ) {
      client.close();
    }
  });

  process.exitCode = failed === 0 ? 0 : 1;
}

for (let i = 0; i < totalClients; i++) {
  const socket = new WebSocket(
    "ws://localhost:5000/ws?matchId=PREDICTION-WRONG-2026&since=16"
  );

  clients.push(socket);

  socket.on("open", () => {
    connected++;
    settled++;

    if (settled === totalClients) {
      finish();
    }
  });

  socket.on("error", (error) => {
    failed++;
    settled++;

    console.log("Connection error:", error.message);

    if (settled === totalClients) {
      finish();
    }
  });
}

setTimeout(() => {
  if (settled < totalClients) {
    finish(true);
  }
}, 10000);
