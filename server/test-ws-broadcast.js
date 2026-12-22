const WebSocket = require("ws");

const totalClients = 50;
const matchId = "PREDICTION-WRONG-2026";

const clients = [];
const receivedClients = new Set();
const pendingEvents = new Map();

let connected = 0;
let failed = 0;
let targetSeq = null;
let finished = false;

function finish(timedOut = false) {
  if (finished) return;
  finished = true;

  console.log("\n===== 50 Client Live Broadcast Test =====");
  console.log("Total clients:", totalClients);
  console.log("Connected:", connected);
  console.log("Failed connections:", failed);
  console.log("Live ball received by:", receivedClients.size);

  if (timedOut) {
    console.log("Result: Timed out waiting for all clients.");
  } else {
    console.log(
      "Result:",
      receivedClients.size === totalClients && failed === 0
        ? "PASSED"
        : "INCOMPLETE"
    );
  }

  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.close();
    }
  });

  process.exitCode =
    !timedOut &&
    receivedClients.size === totalClients &&
    failed === 0 ? 0 : 1;
}

async function addTestBall() {
  try {
    const response = await fetch(
      `http://localhost:5000/api/matches/${matchId}/balls`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          innings: 1,
          overNumber: 3,
          deliveryInOver: 9,
          runs: 1,
          batterRuns: 1,
          extraRuns: 0,
          isLegal: true,
          isWicket: false
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Ball API error:", data);
      finish();
      return;
    }

    targetSeq = data.ball.seq;

    console.log("Test ball created:", targetSeq);

    // Process events received before the API response arrived
    for (let i = 0; i < totalClients; i++) {
      if (pendingEvents.get(i)?.has(targetSeq)) {
        receivedClients.add(i);
      }
    }

    if (receivedClients.size === totalClients) {
      finish();
    }

  } catch (error) {
    console.error("Unable to add test ball:", error.message);
    finish();
  }
}

for (let i = 0; i < totalClients; i++) {
  const client = new WebSocket(
    `ws://localhost:5000/ws?matchId=${matchId}&since=16`
  );

  clients.push(client);

  client.on("open", () => {
    connected++;

    console.log(`Client ${i + 1} connected`);

    if (connected === totalClients) {
      console.log("\nAll clients connected. Sending one test ball...");
      addTestBall();
    }
  });

  client.on("message", (rawData) => {
    const event = JSON.parse(rawData.toString());

    if (event.type !== "ball") return;

    if (!pendingEvents.has(i)) {
      pendingEvents.set(i, new Set());
    }

    pendingEvents.get(i).add(event.seq);

    if (targetSeq !== null && event.seq === targetSeq) {
      receivedClients.add(i);

      if (receivedClients.size === totalClients) {
        finish();
      }
    }
  });

  client.on("error", (error) => {
    failed++;
    console.log(`Client ${i + 1} error:`, error.message);
  });
}

setTimeout(() => {
  if (!finished) {
    finish(true);
  }
}, 15000);
