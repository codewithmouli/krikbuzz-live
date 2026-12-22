
const { GoogleGenerativeAI } = require("@google/generative-ai");
const prisma = require("../config/database");

// Initialize Gemini
const genAI = new GoogleGenerativeAI(
  process.env.GEMINI_API_KEY || ""
);

// Generate a basic factual commentary if Gemini is unavailable
function createFallbackCommentary(ball, match) {
  if (ball.isWicket) {
    return `WICKET! A ${ball.wicketType.toLowerCase().replace(/_/g, " ")} dismissal. The batting side loses a wicket.`;
  }

  if (ball.runs === 0) {
    return "No runs from that delivery. The bowler keeps the scoring under control.";
  }

  if (ball.runs === 4) {
    return "FOUR! A boundary adds four runs to the scoreboard.";
  }

  if (ball.runs === 6) {
    return "SIX! Maximum runs from that delivery.";
  }

  return `${ball.runs} run${ball.runs === 1 ? "" : "s"} added. The scoreboard now reads ${match.totalRuns}/${match.wickets}.`;
}

// Generate commentary using Gemini
async function generateAICommentary(ball, match) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const model = genAI.getGenerativeModel({
    model: "gemini-3.8-flash"
  });

  const prompt = `
You are a professional cricket commentator.

Write one short, engaging live cricket commentary sentence
using ONLY the following verified match data.

Innings: ${ball.innings}
Over: ${ball.overNumber}
Delivery: ${ball.deliveryInOver}
Runs on this ball: ${ball.runs}
Batter runs: ${ball.batterRuns}
Extra runs: ${ball.extraRuns}
Wicket: ${ball.isWicket}
Wicket type: ${ball.wicketType || "None"}
Total score: ${match.totalRuns}/${match.wickets}
Legal balls: ${match.legalBalls}

Rules:
- Do not invent players, teams, shots or events.
- Do not invent match statistics.
- Keep commentary under 30 words.
- Return only the commentary sentence.
`;

  const result = await model.generateContent(prompt);

  return result.response.text().trim();
}

// Generate and save commentary for one ball
async function createBallCommentary(ball, match) {
  let commentaryText;

  try {
    commentaryText = await generateAICommentary(ball, match);

    if (!commentaryText) {
      throw new Error("Gemini returned empty commentary.");
    }

    console.log("AI commentary generated successfully.");

  } catch (error) {
    console.error(
      "AI commentary unavailable. Using fallback:",
      error.message
    );

    commentaryText = createFallbackCommentary(ball, match);
  }

  // Save commentary linked to the ball
  const commentary = await prisma.commentary.upsert({
    where: {
      ballId: ball.id
    },
    update: {
      text: commentaryText
    },
    create: {
      ballId: ball.id,
      text: commentaryText
    }
  });

  return commentary;
}

module.exports = {
  createBallCommentary
};
