
const prisma = require("../config/database");

// GET /api/matches/:id/commentary
// Retrieve all saved commentary for a particular match
async function getMatchCommentary(req, res) {
  try {
    const { id: matchId } = req.params;

    // Check whether the match exists
    const match = await prisma.match.findUnique({
      where: {
        id: matchId
      },
      select: {
        id: true
      }
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found."
      });
    }

    // Retrieve commentary along with its ball information
    const commentary = await prisma.commentary.findMany({
      where: {
        ball: {
          matchId: matchId
        }
      },
      include: {
        ball: {
          select: {
            seq: true,
            innings: true,
            overNumber: true,
            deliveryInOver: true,
            runs: true,
            isWicket: true
          }
        }
      },
      orderBy: {
        ball: {
          seq: "asc"
        }
      }
    });

    return res.status(200).json({
      matchId,
      totalCommentary: commentary.length,
      commentary
    });

  } catch (error) {
    console.error("Get commentary error:", error);

    return res.status(500).json({
      message: "Unable to retrieve match commentary."
    });
  }
}

module.exports = {
  getMatchCommentary
};