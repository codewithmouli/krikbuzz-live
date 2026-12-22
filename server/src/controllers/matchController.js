
const prisma = require("../config/database");

// GET /api/matches
// Retrieve all available cricket matches
async function getMatches(req, res) {
  try {
    const matches = await prisma.match.findMany({
      orderBy: {
        updatedAt: "desc"
      },
      select: {
        id: true,
        title: true,
        status: true,
        currentInnings: true,
        totalRuns: true,
        wickets: true,
        legalBalls: true,
        createdAt: true,
        updatedAt: true
      }
    });

    // Calculate overs and current run rate
    const formattedMatches = matches.map((match) => {
      const overs = `${Math.floor(match.legalBalls / 6)}.${match.legalBalls % 6}`;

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

    res.status(200).json({
      matches: formattedMatches
    });

  } catch (error) {
    console.error("Get matches error:", error);

    res.status(500).json({
      message: "Failed to retrieve matches."
    });
  }
}

// GET /api/matches/:id/balls?since=0
// Retrieve ball-by-ball data for a match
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

    res.status(200).json({
      balls
    });

  } catch (error) {
    console.error("Get match balls error:", error);

    res.status(500).json({
      message: "Failed to retrieve match ball data."
    });
  }
}

module.exports = {
  getMatches,
  getMatchBalls
};
