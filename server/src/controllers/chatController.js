
const { GoogleGenerativeAI } = require("@google/generative-ai");
const prisma = require("../config/database");

const {
  broadcastChatMessage
} = require("../sockets/websocketServer");

const genAI = new GoogleGenerativeAI(
  process.env.GEMINI_API_KEY || ""
);

// Wait before retrying Gemini
function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

// Normalize text before checking it
function normalizeMessage(message) {
  return message
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// Detect explicit threats using deterministic rules
function containsExplicitThreat(message) {
  const normalizedMessage = normalizeMessage(message);

  const threatPatterns = [
    // Examples: "I am going to hurt you", "I'm going to attack you"
    /\bi(?:\s+am|'m)?\s+(?:going to|gonna)\s+(?:hurt|harm|kill|attack|beat|hit|stab|shoot)\s+(?:you|him|her|them|someone|anyone)\b/i,

    // Examples: "I will hurt you", "I'll attack you"
    /\bi(?:\s+will|'ll)\s+(?:hurt|harm|kill|attack|beat|hit|stab|shoot)\s+(?:you|him|her|them|someone|anyone)\b/i,

    // Examples: "We are going to hurt you", "We will attack them"
    /\bwe\s+(?:will|are going to|are gonna)\s+(?:hurt|harm|kill|attack|beat|hit|stab|shoot)\s+(?:you|him|her|them|someone|anyone)\b/i,

    // Conditional threats
    /\b(?:hurt|harm|kill|attack|beat|hit|stab|shoot)\s+(?:you|him|her|them)\s+(?:if|unless|when)\b/i,

    // Explicit threat phrases
    /\b(?:i will make you pay|you will regret this|i am coming for you)\b/i
  ];

  return threatPatterns.some((pattern) =>
    pattern.test(normalizedMessage)
  );
}

// Basic local moderation used when Gemini is unavailable
function moderateLocally(message) {
  const normalizedMessage = normalizeMessage(message);

  const blockedPatterns = [
    /\b(fuck|fucking|shit|bitch|asshole|bastard)\b/i,
    /\b(kill you|i will hurt you|i will attack you|death threat)\b/i,
    /\b(porn|nude|sexual assault)\b/i
  ];

  const isUnsafe =
    containsExplicitThreat(normalizedMessage) ||
    blockedPatterns.some((pattern) =>
      pattern.test(normalizedMessage)
    );

  console.log("Local fallback moderation was used.");

  return !isUnsafe;
}

// Primary Gemini moderation with deterministic threat protection
// and retry handling
async function moderateMessage(message) {

  // Always reject explicitly detected threats before using Gemini
  if (containsExplicitThreat(message)) {
    console.log("Explicit threat rejected by moderation.");
    return false;
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const model = genAI.getGenerativeModel({
    model: "gemini-3.8-flash"
  });

  const prompt = `
You are a strict chat moderation system for a live cricket application.

Reject messages containing:
- Harassment or bullying
- Hate speech or discrimination
- Threats or violent content
- Sexual or explicit content
- Spam or abusive language

Pay particular attention to direct and conditional threats.
Do not approve threats just because they are written as jokes.

Allow normal cricket discussions, criticism, friendly banter,
and ordinary conversational messages.

Return ONLY valid JSON:
{"approved": true}
or
{"approved": false}

User message:
${JSON.stringify(message)}
`;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const result = await model.generateContent(prompt);
      const response = result.response.text().trim();

      const cleanedResponse = response
        .replace(/^```json\s*/i, "")
        .replace(/\s*```$/, "");

      const moderationResult = JSON.parse(cleanedResponse);

      if (typeof moderationResult.approved !== "boolean") {
        throw new Error("Invalid moderation response.");
      }

      return moderationResult.approved;

    } catch (error) {
      const status = Number(error.status);

      const temporaryFailure = [
        429, 500, 502, 503, 504
      ].includes(status);

      if (!temporaryFailure) {
        throw error;
      }

      if (attempt < 3) {
        const delay = attempt * 2000;

        console.log(
          `Gemini unavailable. Retry ${attempt}/2 in ${delay / 1000} seconds.`
        );

        await wait(delay);

      } else {
        console.log(
          "Gemini unavailable after retries. Switching to local moderation."
        );

        return moderateLocally(message);
      }
    }
  }

  throw new Error("Moderation could not be completed.");
}

// POST /api/matches/:id/chat
async function sendChatMessage(req, res) {
  try {
    const { id: matchId } = req.params;
    const { text } = req.body;

    if (
      typeof text !== "string" ||
      text.trim().length === 0 ||
      text.trim().length > 1000
    ) {
      return res.status(400).json({
        message: "Message must contain between 1 and 1000 characters."
      });
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true }
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    const messageText = text.trim();

    const approved = await moderateMessage(messageText);

    if (!approved) {
      return res.status(422).json({
        message: "Your message was rejected by moderation."
      });
    }

    const chatMessage = await prisma.chatMessage.create({
      data: {
        userId: req.user.userId,
        matchId,
        text: messageText,
        moderationStatus: "APPROVED"
      },
      include: {
        user: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    // Broadcast only after the message is saved
    broadcastChatMessage(chatMessage);

    return res.status(201).json({
      message: "Chat message sent successfully.",
      chatMessage
    });

  } catch (error) {
    console.error("Send chat message error:", error);

    return res.status(503).json({
      message: "Chat service is temporarily unavailable."
    });
  }
}

// GET /api/matches/:id/chat
async function getChatMessages(req, res) {
  try {
    const { id: matchId } = req.params;

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true }
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    const messages = await prisma.chatMessage.findMany({
      where: {
        matchId,
        moderationStatus: "APPROVED"
      },
      orderBy: {
        createdAt: "asc"
      },
      take: 100,
      select: {
        id: true,
        text: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    return res.status(200).json({
      messages
    });

  } catch (error) {
    console.error("Get chat messages error:", error);

    return res.status(500).json({
      message: "Failed to retrieve chat messages."
    });
  }
}

module.exports = {
  sendChatMessage,
  getChatMessages
};
