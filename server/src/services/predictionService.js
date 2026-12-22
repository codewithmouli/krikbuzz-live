
const prisma = require("../config/database");

// Convert actual over runs into a prediction bucket
function getActualBucket(totalRuns) {
  if (totalRuns <= 5) {
    return "ZERO_TO_FIVE";
  }

  if (totalRuns <= 10) {
    return "SIX_TO_TEN";
  }

  return "ELEVEN_PLUS";
}

// Calculate points based on the fan's prediction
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

// Score all predictions for a completed over
async function scoreCompletedOver(matchId, innings, overNumber) {
  return prisma.$transaction(async (tx) => {
    // Retrieve all balls from the completed over
    const balls = await tx.ball.findMany({
      where: {
        matchId,
        innings,
        overNumber
      }
    });

    // Do not score an empty over
    if (balls.length === 0) {
      return {
        message: "No balls found for this over."
      };
    }

    // Calculate total runs from all deliveries
    const totalRuns = balls.reduce(
      (sum, ball) => sum + ball.runs,
      0
    );

    // Determine the actual runs bucket
    const actualBucket = getActualBucket(totalRuns);

    // Retrieve predictions for this over
    const predictions = await tx.prediction.findMany({
      where: {
        matchId,
        innings,
        overNumber
      }
    });

    // Update points for each prediction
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