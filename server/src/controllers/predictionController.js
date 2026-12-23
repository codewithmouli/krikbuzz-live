
const prisma = require("../config/database");

const ALLOWED_BUCKETS = {
  "0-5": "ZERO_TO_FIVE",
  "6-10": "SIX_TO_TEN",
  "11+": "ELEVEN_PLUS",
  ZERO_TO_FIVE: "ZERO_TO_FIVE",
  SIX_TO_TEN: "SIX_TO_TEN",
  ELEVEN_PLUS: "ELEVEN_PLUS"
};

// Validate prediction innings and over.
function isValidPredictionPosition(innings, over) {
  return (
    Number.isInteger(innings) &&
    innings >= 1 &&
    innings <= 2 &&
    Number.isInteger(over) &&
    over >= 0 &&
    over <= 49
  );
}

// POST /api/matches/:id/predictions
async function createPrediction(req, res) {
  try {
    const { id: matchId } = req.params;
    const { innings, over, bucket } = req.body;

    // cycleNumber is optional for API compatibility.
    // If omitted, use the match's current cycle.
    const requestedCycleNumber =
      req.body.cycleNumber === undefined
        ? null
        : Number(req.body.cycleNumber);

    if (!isValidPredictionPosition(innings, over)) {
      return res.status(400).json({
        message: "Invalid innings or over number."
      });
    }

    if (
      requestedCycleNumber !== null &&
      (
        !Number.isInteger(requestedCycleNumber) ||
        requestedCycleNumber < 0
      )
    ) {
      return res.status(400).json({
        message: "Invalid cycle number."
      });
    }

    const normalizedBucket = ALLOWED_BUCKETS[bucket];

    if (!normalizedBucket) {
      return res.status(400).json({
        message: "Invalid prediction bucket. Use 0-5, 6-10 or 11+."
      });
    }

    const prediction = await prisma.$transaction(async (tx) => {
      // Lock the match row to prevent a ball and prediction
      // from racing against each other.
      await tx.$queryRaw`
        SELECT id
        FROM \`Match\`
        WHERE id = ${matchId}
        FOR UPDATE
      `;

      const match = await tx.match.findUnique({
        where: {
          id: matchId
        },
        select: {
          id: true,
          status: true,
          phase: true,
          cycleNumber: true,
          currentInnings: true
        }
      });

      if (!match) {
        throw new Error("MATCH_NOT_FOUND");
      }

      if (match.status !== "LIVE") {
        throw new Error("MATCH_NOT_LIVE");
      }

      const cycleNumber =
        requestedCycleNumber === null
          ? match.cycleNumber
          : requestedCycleNumber;

      if (match.cycleNumber !== cycleNumber) {
        throw new Error("INVALID_CYCLE");
      }

      if (
        match.phase !== "FIRST_INNINGS" &&
        match.phase !== "SECOND_INNINGS"
      ) {
        throw new Error("PREDICTIONS_CLOSED");
      }

      if (match.currentInnings !== innings) {
        throw new Error("INVALID_INNINGS");
      }

      // Predictions must be submitted before the first
      // delivery of the selected over.
      const existingBall = await tx.ball.findFirst({
        where: {
          matchId,
          cycleNumber,
          innings,
          overNumber: over
        },
        select: {
          id: true
        }
      });

      if (existingBall) {
        throw new Error("OVER_ALREADY_STARTED");
      }

      return tx.prediction.create({
        data: {
          userId: req.user.userId,
          matchId,
          cycleNumber,
          innings,
          overNumber: over,
          bucket: normalizedBucket
        }
      });
    });

    return res.status(201).json({
      message: "Prediction submitted successfully.",
      prediction
    });

  } catch (error) {
    const errors = {
      MATCH_NOT_FOUND: [
        404,
        "Match not found."
      ],
      MATCH_NOT_LIVE: [
        400,
        "Predictions are closed for this match."
      ],
      INVALID_CYCLE: [
        409,
        "This match cycle has changed. Refresh your prediction."
      ],
      PREDICTIONS_CLOSED: [
        400,
        "Predictions are currently closed."
      ],
      INVALID_INNINGS: [
        400,
        "This is not the current innings."
      ],
      OVER_ALREADY_STARTED: [
        400,
        "Predictions are locked because this over has already started."
      ]
    };

    if (errors[error.message]) {
      const [status, message] = errors[error.message];

      return res.status(status).json({
        message
      });
    }

    if (error.code === "P2002") {
      return res.status(409).json({
        message: "You have already predicted for this over."
      });
    }

    console.error("Create prediction error:", error);

    return res.status(500).json({
      message: "Failed to submit prediction."
    });
  }
}

// GET /api/matches/:id/leaderboard
async function getLeaderboard(req, res) {
  try {
    const { id: matchId } = req.params;

    const match = await prisma.match.findUnique({
      where: {
        id: matchId
      },
      select: {
        id: true,
        cycleNumber: true
      }
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    const results = await prisma.prediction.groupBy({
      by: ["userId"],
      where: {
        matchId,
        cycleNumber: match.cycleNumber
      },
      _sum: {
        points: true
      }
    });

    const userIds = results.map((item) => item.userId);

    const users = await prisma.user.findMany({
      where: {
        id: {
          in: userIds
        }
      },
      select: {
        id: true,
        name: true
      }
    });

    const leaderboard = results
      .map((item) => {
        const user = users.find(
          (entry) => entry.id === item.userId
        );

        return {
          userId: item.userId,
          name: user ? user.name : "Unknown fan",
          points: item._sum.points || 0
        };
      })
      .sort((a, b) => b.points - a.points)
      .map((item, index) => ({
        rank: index + 1,
        ...item
      }));

    return res.status(200).json({
      cycleNumber: match.cycleNumber,
      leaderboard
    });

  } catch (error) {
    console.error("Get leaderboard error:", error);

    return res.status(500).json({
      message: "Failed to retrieve leaderboard."
    });
  }
}

// GET /api/matches/:id/predictions/current
async function getMyPrediction(req, res) {
  try {
    const { id: matchId } = req.params;

    const innings = Number(req.query.innings);
    const over = Number(req.query.over);

    const requestedCycleNumber =
      req.query.cycleNumber === undefined
        ? null
        : Number(req.query.cycleNumber);

    if (!isValidPredictionPosition(innings, over)) {
      return res.status(400).json({
        message: "Invalid innings or over number."
      });
    }

    if (
      requestedCycleNumber !== null &&
      (
        !Number.isInteger(requestedCycleNumber) ||
        requestedCycleNumber < 0
      )
    ) {
      return res.status(400).json({
        message: "Invalid cycle number."
      });
    }

    const match = await prisma.match.findUnique({
      where: {
        id: matchId
      },
      select: {
        id: true,
        cycleNumber: true
      }
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    const cycleNumber =
      requestedCycleNumber === null
        ? match.cycleNumber
        : requestedCycleNumber;

    if (cycleNumber !== match.cycleNumber) {
      return res.status(409).json({
        message: "This match cycle has changed. Refresh your prediction."
      });
    }

    const prediction = await prisma.prediction.findUnique({
      where: {
        userId_matchId_cycleNumber_innings_overNumber: {
          userId: req.user.userId,
          matchId,
          cycleNumber,
          innings,
          overNumber: over
        }
      }
    });

    return res.status(200).json({
      prediction
    });

  } catch (error) {
    console.error("Get current prediction error:", error);

    return res.status(500).json({
      message: "Unable to check your prediction."
    });
  }
}

module.exports = {
  createPrediction,
  getLeaderboard,
  getMyPrediction
};