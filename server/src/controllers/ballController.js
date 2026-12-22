
const prisma = require("../config/database");

const {
  broadcastBall
} = require("../sockets/websocketServer");

const {
  scoreCompletedOver
} = require("../services/predictionService");

const {
  createBallCommentary
} = require("../services/commentaryService");

// Allowed types of extra runs
const ALLOWED_EXTRA_TYPES = [
  "WIDE",
  "NO_BALL",
  "BYE",
  "LEG_BYE",
  "PENALTY"
];

// Allowed types of dismissals
const ALLOWED_WICKET_TYPES = [
  "BOWLED",
  "CAUGHT",
  "LBW",
  "RUN_OUT",
  "STUMPED",
  "HIT_WICKET",
  "RETIRED_HURT",
  "OBSTRUCTING_FIELD"
];

// Create an error with an HTTP status
function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Store one ball and run all related processing
// This function is shared by the normal ball API and simulator.
async function recordBall(matchId, ballData) {
  const {
    innings,
    overNumber,
    deliveryInOver,
    runs,
    batterRuns,
    extraRuns,
    extraType,
    isLegal,
    isWicket,
    wicketType
  } = ballData;

  // Store ball and update scoreboard atomically
  const result = await prisma.$transaction(async (tx) => {

    // Lock the match row until this transaction finishes
    await tx.$queryRaw`
      SELECT id
      FROM \`Match\`
      WHERE id = ${matchId}
      FOR UPDATE
    `;

    // Recheck match status after acquiring the lock
    const currentMatch = await tx.match.findUnique({
      where: { id: matchId },
      select: {
        id: true,
        status: true
      }
    });

    if (!currentMatch) {
      throw createHttpError(404, "Match not found.");
    }

    if (currentMatch.status !== "LIVE") {
      throw createHttpError(
        400,
        "Cannot add balls to a completed match."
      );
    }

    // Read the latest sequence after acquiring the lock
    const lastBall = await tx.ball.findFirst({
      where: { matchId },
      orderBy: { seq: "desc" },
      select: { seq: true }
    });

    const nextSeq = lastBall ? lastBall.seq + 1 : 1;

    // Create the new ball
    const ball = await tx.ball.create({
      data: {
        matchId,
        seq: nextSeq,
        innings,
        overNumber,
        deliveryInOver,
        runs,
        batterRuns,
        extraRuns,
        extraType,
        isLegal,
        isWicket,
        wicketType
      }
    });

    // Update the scoreboard
    const updatedMatch = await tx.match.update({
      where: { id: matchId },
      data: {
        currentInnings: innings,
        totalRuns: { increment: runs },
        wickets: { increment: isWicket ? 1 : 0 },
        legalBalls: { increment: isLegal ? 1 : 0 }
      }
    });

    return {
      ball,
      updatedMatch
    };
  });

  // Broadcast the ball after its database transaction succeeds
  try {
    broadcastBall(result.ball);
  } catch (error) {
    console.error("Ball broadcast error:", error.message);
  }

  // Generate commentary in the background
  createBallCommentary(result.ball, result.updatedMatch)
    .then((commentary) => {
      console.log(
        `Commentary saved for ball ${result.ball.seq}: ${commentary.text}`
      );
    })
    .catch((error) => {
      console.error(
        "Background commentary error:",
        error.message
      );
    });

  // Check whether the over has reached six legal deliveries
  let predictionScoring = null;

  try {
    const legalBallsInOver = await prisma.ball.count({
      where: {
        matchId,
        innings,
        overNumber,
        isLegal: true
      }
    });

    if (legalBallsInOver >= 6) {
      predictionScoring = await scoreCompletedOver(
        matchId,
        innings,
        overNumber
      );
    }
  } catch (scoringError) {
    console.error(
      "Prediction scoring error:",
      scoringError
    );
  }

  return {
    ball: result.ball,
    updatedMatch: result.updatedMatch,
    predictionScoring
  };
}

// Calculate scoreboard details for API responses
function formatScore(match) {
  return {
    totalRuns: match.totalRuns,
    wickets: match.wickets,
    legalBalls: match.legalBalls,

    overs: `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`,

    currentRunRate:
      match.legalBalls > 0
        ? Number(
            (
              match.totalRuns /
              (match.legalBalls / 6)
            ).toFixed(2)
          )
        : 0
  };
}

// POST /api/matches/:id/balls
async function addBall(req, res) {
  try {
    const { id: matchId } = req.params;

    const {
      innings,
      overNumber,
      deliveryInOver,
      runs,
      batterRuns = 0,
      extraRuns = 0,
      extraType = null,
      isLegal = true,
      isWicket = false,
      wicketType = null
    } = req.body;

    // Validate numeric values
    if (
      !Number.isInteger(innings) ||
      !Number.isInteger(overNumber) ||
      !Number.isInteger(deliveryInOver) ||
      !Number.isInteger(runs) ||
      !Number.isInteger(batterRuns) ||
      !Number.isInteger(extraRuns)
    ) {
      return res.status(400).json({
        message: "All score and delivery values must be integers."
      });
    }

    // Validate score values
    if (
      innings < 1 ||
      innings > 4 ||
      overNumber < 0 ||
      deliveryInOver < 1 ||
      deliveryInOver > 10 ||
      runs < 0 ||
      batterRuns < 0 ||
      extraRuns < 0 ||
      runs !== batterRuns + extraRuns
    ) {
      return res.status(400).json({
        message: "Invalid innings, delivery or score values."
      });
    }

    // Validate boolean values
    if (
      typeof isLegal !== "boolean" ||
      typeof isWicket !== "boolean"
    ) {
      return res.status(400).json({
        message: "isLegal and isWicket must be boolean values."
      });
    }

    // Validate extra type
    if (
      extraType !== null &&
      !ALLOWED_EXTRA_TYPES.includes(extraType)
    ) {
      return res.status(400).json({
        message: "Invalid extra type."
      });
    }

    // Validate wicket type
    if (
      wicketType !== null &&
      !ALLOWED_WICKET_TYPES.includes(wicketType)
    ) {
      return res.status(400).json({
        message: "Invalid wicket type."
      });
    }

    // A wicket must have a wicket type
    if (isWicket && !wicketType) {
      return res.status(400).json({
        message: "Wicket type is required when a wicket occurs."
      });
    }

    // Wide and no-ball deliveries cannot be legal balls
    if (
      (extraType === "WIDE" || extraType === "NO_BALL") &&
      isLegal
    ) {
      return res.status(400).json({
        message: "Wide and no-ball deliveries cannot be legal balls."
      });
    }

    const result = await recordBall(matchId, {
      innings,
      overNumber,
      deliveryInOver,
      runs,
      batterRuns,
      extraRuns,
      extraType,
      isLegal,
      isWicket,
      wicketType
    });

    return res.status(201).json({
      message: "Ball added successfully.",
      ball: result.ball,
      score: formatScore(result.updatedMatch),
      predictionScoring: result.predictionScoring
    });

  } catch (error) {
    console.error("Add ball error:", error);

    return res.status(error.status || 500).json({
      message: error.status
        ? error.message
        : "Failed to add ball."
    });
  }
}

module.exports = {
  addBall,
  recordBall
};
