
const express = require("express");

const {
  getMatches,
  getMatchBalls
} = require("../controllers/matchController");

const {
  addBall
} = require("../controllers/ballController");

const {
  getMatchCommentary
} = require("../controllers/commentaryController");

const {
  askMatchQuestion
} = require("../controllers/qaController");

const {
  simulateMatch
} = require("../controllers/simulationController");

const {
  authenticateToken
} = require("../middleware/authMiddleware");

const {
  authorizeRole
} = require("../middleware/roleMiddleware");

const router = express.Router();

// Get all matches
router.get("/", getMatches);

// Admin-only match simulation
router.post(
  "/:id/simulate",
  authenticateToken,
  authorizeRole("ADMIN"),
  simulateMatch
);

// Get balls for a particular match
router.get("/:id/balls", getMatchBalls);

// Add a new ball to a match
router.post("/:id/balls", addBall);

// Get AI commentary for a particular match
router.get("/:id/commentary", getMatchCommentary);

// Ask an AI-powered question about a match
router.post("/:id/ask", askMatchQuestion);

module.exports = router;
