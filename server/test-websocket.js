
const WebSocket = require("ws");

// Connect to the live India vs Australia match
const ws = new WebSocket(
  "ws://localhost:5000/ws?matchId=IND-vs-AUS-2026&since=9"
);

// Connection successful
ws.on("open", () => {
  console.log("Connected to Krikbuzz Live WebSocket!");
  console.log("Waiting for ball updates...");
});

// Receive messages from the backend
ws.on("message", (data) => {
  const message = JSON.parse(data.toString());

  console.log("Received message:");
  console.log(JSON.stringify(message, null, 2));
});

// Handle connection errors
ws.on("error", (error) => {
  console.error("WebSocket error:", error.message);
});

// Handle disconnection
ws.on("close", () => {
  console.log("WebSocket connection closed.");
});
