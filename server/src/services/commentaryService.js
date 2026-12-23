
const prisma = require("../config/database");

const GEMINI_EVERY_N_BALLS = 12;
const GEMINI_COOLDOWN_MS = 15 * 60 * 60 * 1000;

let geminiPausedUntil = 0;

function getFallbackCommentary(ball) {
  if (ball.isWicket) {
    return `WICKET! ${ball.wicketType || "A dismissal"}! The batting side loses a wicket.`;
  }

  if (ball.extraType === "WIDE") {
    return "Wide ball! An extra run is added to the scoreboard.";
  }

  if (ball.extraType === "NO_BALL") {
    return "No-ball! An extra run is awarded to the batting side.";
  }

  if (ball.runs === 0) {
    return "Dot ball! No runs from that delivery. The bowler keeps the scoring under control.";
  }

  if (ball.batterRuns === 6) {
    return "SIX! Maximum runs from that delivery.";
  }

  if (ball.batterRuns === 4) {
    return "FOUR! Excellent shot, racing away to the boundary.";
  }

  return `${ball.runs} run${ball.runs === 1 ? "" : "s"} added.`;
}

async function generateGeminiCommentary(ball, match) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return null;
  }

  const prompt = `
You are a professional cricket commentator.

Match: ${match.title}
Current score: ${match.totalRuns}/${match.wickets}
Delivery: ${ball.overNumber}.${ball.deliveryInOver}
Runs: ${ball.runs}
Batter runs: ${ball.batterRuns}
Extra runs: ${ball.extraRuns}
Extra type: ${ball.extraType || "NONE"}
Wicket: ${ball.isWicket}
Wicket type: ${ball.wicketType || "NONE"}

Write one short, natural cricket commentary sentence.
Do not invent player names or match details.
`;

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=" + apiKey,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ]
        })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();

      if (response.status === 429) {
        geminiPausedUntil = Date.now() + GEMINI_COOLDOWN_MS;
      }

      throw new Error(`Gemini API error ${response.status}: ${errorText}`);
    }

    const data = await response.json();

    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch (error) {
    console.error("Gemini commentary unavailable:", error.message);
    return null;
  }
}

async function createBallCommentary(ball, match) {
  try {
    let commentary = getFallbackCommentary(ball);

    const shouldTryGemini =
      ball.seq % GEMINI_EVERY_N_BALLS === 0 &&
      Date.now() >= geminiPausedUntil;

    if (shouldTryGemini) {
      const aiCommentary = await generateGeminiCommentary(ball, match);

      if (aiCommentary) {
        commentary = aiCommentary;
      }
    }

    await prisma.commentary.upsert({
      where: {
        ballId: ball.id
      },
      update: {
        text: commentary
      },
      create: {
        ballId: ball.id,
        text: commentary
      }
    });

    console.log(`Commentary saved for ball ${ball.seq}: ${commentary}`);

    return commentary;
  } catch (error) {
    console.error("Commentary save failed:", error);
    return null;
  }
}

module.exports = {
  createBallCommentary
};
