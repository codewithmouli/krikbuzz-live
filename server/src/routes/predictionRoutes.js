
const express = require("express");

const {
  createPrediction,
  getLeaderboard,
  getMyPrediction
} = require("../controllers/predictionController");

const {
  authenticateToken
} = require("../middleware/authMiddleware");

const router = express.Router();

// Submit a prediction (logged-in fans only)
router.post(
  "/:id/predictions",
  authenticateToken,
  createPrediction
);

// Check the logged-in fan's prediction for a particular over
router.get(
  "/:id/predictions/current",
  authenticateToken,
  getMyPrediction
);

// Get match leaderboard
router.get(
  "/:id/leaderboard",
  getLeaderboard
);

module.exports = router;
