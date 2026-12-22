
const { rateLimit } = require("express-rate-limit");

// Allow each authenticated fan 5 messages every 10 seconds
const chatRateLimiter = rateLimit({
  windowMs: 10 * 1000,
  limit: 5,

  // Identify each fan using their authenticated user ID
  keyGenerator: (req) => req.user.userId,

  standardHeaders: "draft-7",
  legacyHeaders: false,

  message: {
    message: "Too many messages. Please wait before sending another message."
  }
});

module.exports = chatRateLimiter;