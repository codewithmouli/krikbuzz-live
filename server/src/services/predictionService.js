
const prisma = require("../config/database");

// Convert actual over runs into a prediction bucket.
function getActualBucket(totalRuns) {
  if (totalRuns <= 5) {
    return "ZERO_TO_FIVE";
  }

  if (totalRuns <= 10) {
    return "SIX_TO_TEN";
  }

  return "ELEVEN_PLUS";
}

// Calculate points based on the fan's prediction.
function calculatePoints(predictedBucket, actualBucket) {
  const buckets = [
    "ZERO_TO_FIVE",
    "SIX_TO_TEN",
    "ELEVEN_PLUS"
  ];

  const predictedIndex = buckets.indexOf(predictedBucket);
  const actualIndex = buckets.indexOf(actualBucket);

  if (predictedIndex === actualIndex) {
    return 10;
  }

  if (Math.abs(predictedIndex - actualIndex) === 1) {
    return 3;
  }

  return 0;
}

// Score predictions for one completed over
// within a specific ODI cycle.
async function scoreCompletedOver(
  matchId,
  innings,
  overNumber,
  cycleNumber = 0
) {
  return prisma.$transaction(async (tx) => {
    const balls = await tx.ball.findMany({
      where: {
        matchId,
        cycleNumber,
        innings,
        overNumber
      }
    });

    if (balls.length === 0) {
      return {
        message: "No balls found for this over."
      };
    }

    const totalRuns = balls.reduce(
      (sum, ball) => sum + ball.runs,
      0
    );

    const actualBucket = getActualBucket(totalRuns);

    const predictions = await tx.prediction.findMany({
      where: {
        matchId,
        cycleNumber,
        innings,
        overNumber
      }
    });

    for (const prediction of predictions) {
      const points = calculatePoints(
        prediction.bucket,
        actualBucket
      );

      await tx.prediction.update({
        where: {
          id: prediction.id
        },
        data: {
          points
        }
      });
    }

    return {
      message: "Over predictions scored successfully.",
      cycleNumber,
      innings,
      overNumber,
      totalRuns,
      actualBucket,
      predictionsScored: predictions.length
    };
  });
}

module.exports = {
  getActualBucket,
  calculatePoints,
  scoreCompletedOver
};