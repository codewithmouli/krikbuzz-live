
const express = require("express");

const {
  sendChatMessage,
  getChatMessages
} = require("../controllers/chatController");

const {
  authenticateToken
} = require("../middleware/authMiddleware");

const chatRateLimiter = require("../middleware/chatRateLimiter");

const router = express.Router();

// Send a chat message
// First authenticate, then apply rate limiting, then process the message
router.post(
  "/:id/chat",
  authenticateToken,
  chatRateLimiter,
  sendChatMessage
);

// Retrieve chat messages
router.get(
  "/:id/chat",
  authenticateToken,
  getChatMessages
);

module.exports = router;
