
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

// Import automatic demo match simulator controls
const {
  startDemoMatchSimulator,
  pauseDemoMatchSimulator,
  resumeDemoMatchSimulator,
  isDemoMatchSimulatorPaused
} = require("./services/demoMatchSimulator");

const app = express();

// CORS configuration
const defaultOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
];

const configuredOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = new Set([
  ...defaultOrigins,
  ...configuredOrigins
]);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Origin not allowed by CORS."));
  }
}));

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
app.get(
  "/api/auth/profile",
  authenticateToken,
  async (req, res) => {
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
  }
);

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

// Admin-only: Pause automatic demo match simulation
app.post(
  "/api/admin/demo-simulator/pause",
  authenticateToken,
  authorizeRole("ADMIN"),
  (req, res) => {
    try {
      pauseDemoMatchSimulator();

      res.status(200).json({
        status: "success",
        message: "Demo match simulator paused.",
        paused: isDemoMatchSimulatorPaused()
      });

    } catch (error) {
      console.error("Simulator pause failed:", error);

      res.status(500).json({
        status: "error",
        message: "Could not pause the demo simulator."
      });
    }
  }
);

// Admin-only: Resume automatic demo match simulation
app.post(
  "/api/admin/demo-simulator/resume",
  authenticateToken,
  authorizeRole("ADMIN"),
  (req, res) => {
    try {
      resumeDemoMatchSimulator();

      res.status(200).json({
        status: "success",
        message: "Demo match simulator resumed.",
        paused: isDemoMatchSimulatorPaused()
      });

    } catch (error) {
      console.error("Simulator resume failed:", error);

      res.status(500).json({
        status: "error",
        message: "Could not resume the demo simulator."
      });
    }
  }
);

// Admin-only: Check automatic demo match simulation status
app.get(
  "/api/admin/demo-simulator/status",
  authenticateToken,
  authorizeRole("ADMIN"),
  (req, res) => {
    res.status(200).json({
      status: "success",
      paused: isDemoMatchSimulatorPaused()
    });
  }
);

// Home route
app.get("/", (req, res) => {
  res.send("Welcome to Krikbuzz Live API!");
});

// Create shared HTTP server for Express and WebSocket
const server = http.createServer(app);

// Attach WebSocket endpoint
attachWebSocketServer(server);

// Start backend server
async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from .env");
    }

    // Connect to MySQL
    await prisma.$connect();

    console.log("MySQL database connected successfully!");

    // Create demo match and start automatic ball simulation
    await startDemoMatchSimulator();

    const PORT = process.env.PORT || 5000;

    // Start HTTP and WebSocket server
    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Krikbuzz Live server running on port ${PORT}`);
      console.log("WebSocket endpoint available at /ws");
      console.log("Automatic demo match is running.");
    });

  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();
