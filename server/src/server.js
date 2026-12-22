
const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const http = require("http");

const prisma = require("./config/database");

// Import API routes
const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");

// Import authentication middleware
const { authenticateToken } = require("./middleware/authMiddleware");
const { authorizeRole } = require("./middleware/roleMiddleware");

// Import WebSocket server
const {
  attachWebSocketServer
} = require("./sockets/websocketServer");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(helmet());

// Authentication APIs
app.use("/api/auth", authRoutes);

// Match APIs
app.use("/api/matches", matchRoutes);

// Prediction and leaderboard APIs
app.use("/api/matches", predictionRoutes);

// Chat APIs
app.use("/api/matches", chatRoutes);

// Health check API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok"
  });
});

// Database test API
app.get("/api/db-test", async (req, res) => {
  try {
    const userCount = await prisma.user.count();

    res.status(200).json({
      status: "success",
      message: "MySQL database connected successfully!",
      users: userCount
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: "error",
      message: "Database connection failed"
    });
  }
});

// Protected profile API
app.get("/api/auth/profile", authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: req.user.userId
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    res.status(200).json({
      message: "Authentication successful!",
      user
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Something went wrong."
    });
  }
});

// Admin-only dashboard API
app.get(
  "/api/admin/dashboard",
  authenticateToken,
  authorizeRole("ADMIN"),
  (req, res) => {
    res.status(200).json({
      message: "Welcome to the Admin Dashboard!",
      user: req.user
    });
  }
);

// Home route
app.get("/", (req, res) => {
  res.send("Welcome to Krikbuzz Live API!");
});

// Create a shared HTTP server for Express and WebSocket
const server = http.createServer(app);

// Attach the WebSocket endpoint to the HTTP server
attachWebSocketServer(server);

// Start server
async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from .env");
    }

    await prisma.$connect();

    console.log("MySQL database connected successfully!");

    const PORT = process.env.PORT || 5000;

    server.listen(PORT, () => {
      console.log(`Krikbuzz Live server running on port ${PORT}`);
      console.log("WebSocket endpoint available at /ws");
    });

  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();
