
const prisma = require("../config/database");

const {
  broadcastBall,
  broadcastMatchState
} = require("../sockets/websocketServer");

const {
  scoreCompletedOver
} = require("../services/predictionService");

const {
  createBallCommentary
} = require("../services/commentaryService");

const ALLOWED_EXTRA_TYPES = [
  "WIDE",
  "NO_BALL",
  "BYE",
  "LEG_BYE",
  "PENALTY"
];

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

const MAX_OVERS = 50;
const MAX_WICKETS = 10;
const MAX_LEGAL_BALLS = MAX_OVERS * 6;

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Store a delivery and update the ODI state atomically.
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

  if (
    !Number.isInteger(innings) ||
    !Number.isInteger(overNumber) ||
    !Number.isInteger(deliveryInOver) ||
    innings < 1 ||
    innings > 2 ||
    overNumber < 0 ||
    overNumber >= MAX_OVERS
  ) {
    throw createHttpError(400, "Invalid ODI delivery position.");
  }

  const result = await prisma.$transaction(async (tx) => {
    // Lock the match row to prevent concurrent scoreboard updates.
    await tx.$queryRaw`
      SELECT id
      FROM \`Match\`
      WHERE id = ${matchId}
      FOR UPDATE
    `;

    const currentMatch = await tx.match.findUnique({
      where: { id: matchId }
    });

    if (!currentMatch) {
      throw createHttpError(404, "Match not found.");
    }

    if (currentMatch.status !== "LIVE") {
      throw createHttpError(400, "Match is not live.");
    }

    if (
      currentMatch.phase !== "FIRST_INNINGS" &&
      currentMatch.phase !== "SECOND_INNINGS"
    ) {
      throw createHttpError(
        400,
        "The match is not accepting deliveries in this phase."
      );
    }

    if (innings !== currentMatch.currentInnings) {
      throw createHttpError(
        400,
        "Delivery innings does not match the current innings."
      );
    }

    if (
      (innings === 1 && currentMatch.phase !== "FIRST_INNINGS") ||
      (innings === 2 && currentMatch.phase !== "SECOND_INNINGS")
    ) {
      throw createHttpError(400, "Invalid innings phase.");
    }

    if (
      currentMatch.wickets >= MAX_WICKETS ||
      currentMatch.legalBalls >= MAX_LEGAL_BALLS
    ) {
      throw createHttpError(
        400,
        "The innings has already reached its limit."
      );
    }

    // Read the global sequence number across all ODI cycles.
    const lastBall = await tx.ball.findFirst({
      where: { matchId },
      orderBy: { seq: "desc" },
      select: { seq: true }
    });

    const nextSeq = lastBall ? lastBall.seq + 1 : 1;

    // Save the delivery with its cycle number.
    const ball = await tx.ball.create({
      data: {
        matchId,
        cycleNumber: currentMatch.cycleNumber,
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

    // RETIRED_HURT does not count as a wicket.
    const countsAsWicket =
      isWicket && wicketType !== "RETIRED_HURT";

    // Update the current innings scoreboard.
    let updatedMatch = await tx.match.update({
      where: { id: matchId },
      data: {
        totalRuns: { increment: runs },
        wickets: { increment: countsAsWicket ? 1 : 0 },
        legalBalls: { increment: isLegal ? 1 : 0 }
      }
    });

    const inningsFinished =
      updatedMatch.wickets >= MAX_WICKETS ||
      updatedMatch.legalBalls >= MAX_LEGAL_BALLS;

    let targetReached = false;
    let inningsEnded = false;

    if (innings === 1 && inningsFinished) {
      // Save first innings and prepare the chase.
      updatedMatch = await tx.match.update({
        where: { id: matchId },
        data: {
          phase: "INNINGS_BREAK",
          currentInnings: 2,
          firstInningsRuns: updatedMatch.totalRuns,
          firstInningsWickets: updatedMatch.wickets,
          firstInningsLegalBalls: updatedMatch.legalBalls,
          target: updatedMatch.totalRuns + 1,
          totalRuns: 0,
          wickets: 0,
          legalBalls: 0
        }
      });

      inningsEnded = true;
    }

    if (innings === 2) {
      targetReached =
        updatedMatch.totalRuns >= (currentMatch.target || Infinity);

      const chaseFinished =
        targetReached || inningsFinished;

      if (chaseFinished) {
        let matchResult;

        if (targetReached) {
          const wicketsRemaining =
            MAX_WICKETS - updatedMatch.wickets;

          matchResult =
            `Team 2 won by ${wicketsRemaining} wicket(s).`;
        } else if (
          updatedMatch.totalRuns === currentMatch.firstInningsRuns
        ) {
          matchResult = "Match tied.";
        } else {
          const runsDifference =
            currentMatch.firstInningsRuns - updatedMatch.totalRuns;

          matchResult =
            `Team 1 won by ${runsDifference} run(s).`;
        }

        updatedMatch = await tx.match.update({
          where: { id: matchId },
          data: {
            phase: "COMPLETED",
            status: "COMPLETED",
            result: matchResult
          }
        });

        inningsEnded = true;
      }
    }

    return {
      ball,
      updatedMatch,
      inningsEnded,
      targetReached
    };
  });

  // Broadcast the saved delivery.
  try {
    broadcastBall(result.ball);
  } catch (error) {
    console.error("Ball broadcast error:", error.message);
  }

  // Broadcast the latest scoreboard and match phase.
  try {
    broadcastMatchState(result.updatedMatch);
  } catch (error) {
    console.error("Match state broadcast error:", error.message);
  }

  // Generate commentary without blocking the next delivery.
  createBallCommentary(result.ball, result.updatedMatch)
    .catch((error) => {
      console.error(
        "Background commentary error:",
        error.message
      );
    });

  // Score predictions after six legal balls OR when the innings ends.
  let predictionScoring = null;

  try {
    const legalBallsInOver = await prisma.ball.count({
      where: {
        matchId,
        cycleNumber: result.ball.cycleNumber,
        innings,
        overNumber,
        isLegal: true
      }
    });

    const overFinished =
      legalBallsInOver >= 6 || result.inningsEnded;

    if (overFinished) {
      predictionScoring = await scoreCompletedOver(
        matchId,
        innings,
        overNumber,
        result.ball.cycleNumber
      );
    }
  } catch (error) {
    console.error("Prediction scoring error:", error);
  }

  return {
    ball: result.ball,
    updatedMatch: result.updatedMatch,
    predictionScoring
  };
}

// Format scoreboard information for API responses.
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

    if (
      innings < 1 ||
      innings > 2 ||
      overNumber < 0 ||
      overNumber >= MAX_OVERS ||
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

    if (
      typeof isLegal !== "boolean" ||
      typeof isWicket !== "boolean"
    ) {
      return res.status(400).json({
        message: "isLegal and isWicket must be boolean values."
      });
    }

    if (
      extraType !== null &&
      !ALLOWED_EXTRA_TYPES.includes(extraType)
    ) {
      return res.status(400).json({
        message: "Invalid extra type."
      });
    }

    if (
      wicketType !== null &&
      !ALLOWED_WICKET_TYPES.includes(wicketType)
    ) {
      return res.status(400).json({
        message: "Invalid wicket type."
      });
    }

    if (isWicket && !wicketType) {
      return res.status(400).json({
        message: "Wicket type is required when a wicket occurs."
      });
    }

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
      match: result.updatedMatch,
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
  recordBall,
  formatScore
};
