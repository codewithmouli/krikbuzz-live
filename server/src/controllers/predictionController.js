
const prisma = require("../config/database");

// Allowed prediction buckets
const ALLOWED_BUCKETS = [
  "ZERO_TO_FIVE",
  "SIX_TO_TEN",
  "ELEVEN_PLUS"
];

// POST /api/matches/:id/predictions
// Allow a logged-in fan to predict runs for an upcoming over
async function createPrediction(req, res) {
  try {
    const { id: matchId } = req.params;
    const { innings, over, bucket } = req.body;

    // Validate innings and over numbers
    if (
      !Number.isInteger(innings) ||
      innings < 1 ||
      innings > 4 ||
      !Number.isInteger(over) ||
      over < 0
    ) {
      return res.status(400).json({
        message: "Invalid innings or over number."
      });
    }

    // Validate prediction bucket
    if (!ALLOWED_BUCKETS.includes(bucket)) {
      return res.status(400).json({
        message: "Invalid prediction bucket."
      });
    }

    // Use a transaction to prevent race conditions
    const prediction = await prisma.$transaction(async (tx) => {

      // Lock the match row.
      // Ball creation uses the same lock.
      await tx.$queryRaw`
        SELECT id
        FROM \`Match\`
        WHERE id = ${matchId}
        FOR UPDATE
      `;

      // Check whether the match exists and is live
      const match = await tx.match.findUnique({
        where: { id: matchId },
        select: {
          id: true,
          status: true
        }
      });

      if (!match) {
        const error = new Error("MATCH_NOT_FOUND");
        throw error;
      }

      if (match.status !== "LIVE") {
        const error = new Error("MATCH_NOT_LIVE");
        throw error;
      }

      // Check whether the requested over has already started
      const existingBall = await tx.ball.findFirst({
        where: {
          matchId,
          innings,
          overNumber: over
        },
        select: {
          id: true
        }
      });

      if (existingBall) {
        const error = new Error("OVER_ALREADY_STARTED");
        throw error;
      }

      // Save the fan's prediction
      return tx.prediction.create({
        data: {
          userId: req.user.userId,
          matchId,
          innings,
          overNumber: over,
          bucket
        }
      });
    });

    return res.status(201).json({
      message: "Prediction submitted successfully.",
      prediction
    });

  } catch (error) {

    // Handle custom validation errors
    if (error.message === "MATCH_NOT_FOUND") {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    if (error.message === "MATCH_NOT_LIVE") {
      return res.status(400).json({
        message: "Predictions are closed for this match."
      });
    }

    if (error.message === "OVER_ALREADY_STARTED") {
      return res.status(400).json({
        message: "Predictions are locked because this over has already started."
      });
    }

    // Prevent duplicate predictions for the same over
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
// Display fan rankings based on prediction points
async function getLeaderboard(req, res) {
  try {
    const { id: matchId } = req.params;

    // Check whether the match exists
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true }
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    // Get each fan's total prediction points
    const results = await prisma.prediction.groupBy({
      by: ["userId"],
      where: { matchId },
      _sum: {
        points: true
      }
    });

    // Retrieve public user details
    const userIds = results.map((item) => item.userId);

    const users = await prisma.user.findMany({
      where: {
        id: { in: userIds }
      },
      select: {
        id: true,
        name: true
      }
    });

    // Combine user details and points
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
// Check whether the logged-in fan has predicted for a particular over
async function getMyPrediction(req, res) {
  try {
    const { id: matchId } = req.params;
    const innings = Number(req.query.innings);
    const over = Number(req.query.over);

    // Validate innings and over numbers
    if (
      !Number.isInteger(innings) ||
      innings < 1 ||
      innings > 4 ||
      !Number.isInteger(over) ||
      over < 0
    ) {
      return res.status(400).json({
        message: "Invalid innings or over number."
      });
    }

    // Check the logged-in user's prediction
    const prediction = await prisma.prediction.findUnique({
      where: {
        userId_matchId_innings_overNumber: {
          userId: req.user.userId,
          matchId,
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
