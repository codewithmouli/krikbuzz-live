
const prisma = require("../config/database");

// GET /api/matches
// Retrieve public cricket matches.
async function getMatches(req, res) {
  try {
    const matches = await prisma.match.findMany({
      where: {
        id: {
          notIn: [
            "PREDICTION-WRONG-2026",
            "PREDICTION-ADJACENT-2026",
            "PREDICTION-TEST-2026"
          ]
        }
      },
      orderBy: {
        updatedAt: "desc"
      },
      select: {
        id: true,
        title: true,
        status: true,
        phase: true,
        cycleNumber: true,
        currentInnings: true,
        totalRuns: true,
        wickets: true,
        legalBalls: true,
        firstInningsRuns: true,
        firstInningsWickets: true,
        firstInningsLegalBalls: true,
        target: true,
        result: true,
        createdAt: true,
        updatedAt: true
      }
    });

    // Always display the automatic demo match first.
    const orderedMatches = [...matches].sort((a, b) => {
      const demoFirst =
        Number(b.id === "demo") - Number(a.id === "demo");

      if (demoFirst !== 0) {
        return demoFirst;
      }

      return b.updatedAt.getTime() - a.updatedAt.getTime();
    });

    const formattedMatches = orderedMatches.map((match) => {
      const overs =
        `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`;

      const currentRunRate =
        match.legalBalls > 0
          ? Number(
              (
                match.totalRuns /
                (match.legalBalls / 6)
              ).toFixed(2)
            )
          : 0;

      return {
        ...match,
        overs,
        currentRunRate
      };
    });

    return res.status(200).json({
      matches: formattedMatches
    });

  } catch (error) {
    console.error("Get matches error:", error);

    return res.status(500).json({
      message: "Failed to retrieve matches."
    });
  }
}

// GET /api/matches/:id/balls?since=0
// Retrieve historical and live ball data.
async function getMatchBalls(req, res) {
  try {
    const { id } = req.params;
    const since = Number(req.query.since || 0);

    if (!Number.isSafeInteger(since) || since < 0) {
      return res.status(400).json({
        message: "The since value must be a non-negative integer."
      });
    }

    const match = await prisma.match.findUnique({
      where: { id },
      select: { id: true }
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    const balls = await prisma.ball.findMany({
      where: {
        matchId: id,
        seq: {
          gt: since
        }
      },
      orderBy: {
        seq: "asc"
      }
    });

    return res.status(200).json({
      balls
    });

  } catch (error) {
    console.error("Get match balls error:", error);

    return res.status(500).json({
      message: "Failed to retrieve match ball data."
    });
  }
}

module.exports = {
  getMatches,
  getMatchBalls
};
