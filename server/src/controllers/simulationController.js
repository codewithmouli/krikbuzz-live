
const prisma = require("../config/database");

const {
  recordBall
} = require("./ballController");

// Sample run sequence used by the match simulator
const RUN_SEQUENCE = [0, 1, 2, 4, 1, 6];

// POST /api/matches/:id/simulate
async function simulateMatch(req, res) {
  const { id: matchId } = req.params;

  try {
    // Simulate six balls by default
    const requestedBalls = req.body?.balls ?? 6;

    if (
      !Number.isInteger(requestedBalls) ||
      requestedBalls < 1 ||
      requestedBalls > 30
    ) {
      return res.status(400).json({
        message: "Simulation must contain between 1 and 30 balls."
      });
    }

    // Check whether the match exists
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: {
        id: true,
        status: true,
        currentInnings: true
      }
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    if (match.status !== "LIVE") {
      return res.status(400).json({
        message: "Cannot simulate a completed match."
      });
    }

    const innings = match.currentInnings;

    // Find the latest delivery in the current innings
    const latestBall = await prisma.ball.findFirst({
      where: {
        matchId,
        innings
      },
      orderBy: {
        seq: "desc"
      }
    });

    let overNumber = 0;
    let deliveryInOver = 1;
    let legalBallsInOver = 0;

    if (latestBall) {
      overNumber = latestBall.overNumber;
      deliveryInOver = latestBall.deliveryInOver + 1;

      legalBallsInOver = await prisma.ball.count({
        where: {
          matchId,
          innings,
          overNumber,
          isLegal: true
        }
      });

      // Move to the next over if the previous one is complete
      if (legalBallsInOver >= 6) {
        overNumber++;
        deliveryInOver = 1;
        legalBallsInOver = 0;
      }
    }

    if (deliveryInOver > 10) {
      return res.status(409).json({
        message: "The current over has no available delivery slot."
      });
    }

    const simulatedBalls = [];
    const predictionScoringEvents = [];

    // Generate and store simulated deliveries
    for (let i = 0; i < requestedBalls; i++) {

      // Start a new over after six legal balls
      if (legalBallsInOver >= 6) {
        overNumber++;
        deliveryInOver = 1;
        legalBallsInOver = 0;
      }

      if (deliveryInOver > 10) {
        return res.status(409).json({
          message: "Simulation stopped because the over is full.",
          simulatedBallCount: simulatedBalls.length,
          balls: simulatedBalls
        });
      }

      const runs = RUN_SEQUENCE[i % RUN_SEQUENCE.length];

      const result = await recordBall(matchId, {
        innings,
        overNumber,
        deliveryInOver,
        runs,
        batterRuns: runs,
        extraRuns: 0,
        extraType: null,
        isLegal: true,
        isWicket: false,
        wicketType: null
      });

      simulatedBalls.push(result.ball);

      if (result.predictionScoring) {
        predictionScoringEvents.push(result.predictionScoring);
      }

      legalBallsInOver++;
      deliveryInOver++;
    }

    // Return the latest scoreboard
    const updatedMatch = await prisma.match.findUnique({
      where: { id: matchId }
    });

    return res.status(201).json({
      message: "Match simulation completed successfully.",
      matchId,
      simulatedBallCount: simulatedBalls.length,
      balls: simulatedBalls,
      predictionScoringEvents,

      score: {
        totalRuns: updatedMatch.totalRuns,
        wickets: updatedMatch.wickets,
        legalBalls: updatedMatch.legalBalls,

        overs: `${Math.floor(updatedMatch.legalBalls / 6)}.${updatedMatch.legalBalls % 6}`,

        currentRunRate:
          updatedMatch.legalBalls > 0
            ? Number(
                (
                  updatedMatch.totalRuns /
                  (updatedMatch.legalBalls / 6)
                ).toFixed(2)
              )
            : 0
      }
    });

  } catch (error) {
    console.error("Match simulation error:", error);

    return res.status(error.status || 500).json({
      message: error.status
        ? error.message
        : "Failed to simulate the match."
    });
  }
}

module.exports = {
  simulateMatch
};
