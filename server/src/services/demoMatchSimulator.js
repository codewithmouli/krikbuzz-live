
const prisma = require("../config/database");

const {
  recordBall
} = require("../controllers/ballController");

const {
  broadcastMatchState
} = require("../sockets/websocketServer");

// Match configuration.
const MATCH_ID = "demo";

const INTERVAL_MS = 3000;
const INNINGS_BREAK_MS = 5000;
const RESULT_DISPLAY_MS = 12000;

const MAX_OVERS = 50;
const MAX_WICKETS = 10;
const MAX_LEGAL_BALLS = MAX_OVERS * 6;

const DELIVERY_OUTCOMES = [
  { runs: 0, batterRuns: 0, extraRuns: 0, isLegal: true, isWicket: false },
  { runs: 0, batterRuns: 0, extraRuns: 0, isLegal: true, isWicket: false },
  { runs: 1, batterRuns: 1, extraRuns: 0, isLegal: true, isWicket: false },
  { runs: 1, batterRuns: 1, extraRuns: 0, isLegal: true, isWicket: false },
  { runs: 2, batterRuns: 2, extraRuns: 0, isLegal: true, isWicket: false },
  { runs: 3, batterRuns: 3, extraRuns: 0, isLegal: true, isWicket: false },
  { runs: 4, batterRuns: 4, extraRuns: 0, isLegal: true, isWicket: false },
  { runs: 4, batterRuns: 4, extraRuns: 0, isLegal: true, isWicket: false },
  { runs: 6, batterRuns: 6, extraRuns: 0, isLegal: true, isWicket: false },
  {
    runs: 0,
    batterRuns: 0,
    extraRuns: 0,
    isLegal: true,
    isWicket: true,
    wicketType: "BOWLED"
  },
  {
    runs: 0,
    batterRuns: 0,
    extraRuns: 0,
    isLegal: true,
    isWicket: true,
    wicketType: "CAUGHT"
  },
  {
    runs: 1,
    batterRuns: 0,
    extraRuns: 1,
    extraType: "WIDE",
    isLegal: false,
    isWicket: false
  },
  {
    runs: 1,
    batterRuns: 0,
    extraRuns: 1,
    extraType: "NO_BALL",
    isLegal: false,
    isWicket: false
  }
];

let isStarted = false;
let isPaused = false;
let isTickRunning = false;
let timer = null;

function getRandomDelivery() {
  const index = Math.floor(
    Math.random() * DELIVERY_OUTCOMES.length
  );

  return { ...DELIVERY_OUTCOMES[index] };
}

// Find the next delivery position using recorded balls.
async function getNextDeliveryPosition(
  matchId,
  cycleNumber,
  innings
) {
  const latestBall = await prisma.ball.findFirst({
    where: {
      matchId,
      cycleNumber,
      innings
    },
    orderBy: {
      seq: "desc"
    }
  });

  if (!latestBall) {
    return {
      overNumber: 0,
      deliveryInOver: 1
    };
  }

  const overNumber = latestBall.overNumber;

  const deliveriesInOver = await prisma.ball.count({
    where: {
      matchId,
      cycleNumber,
      innings,
      overNumber
    }
  });

  const legalBallsInOver = await prisma.ball.count({
    where: {
      matchId,
      cycleNumber,
      innings,
      overNumber,
      isLegal: true
    }
  });

  if (legalBallsInOver >= 6) {
    return {
      overNumber: overNumber + 1,
      deliveryInOver: 1
    };
  }

  return {
    overNumber,
    deliveryInOver: deliveriesInOver + 1
  };
}

// Move from innings break to second innings.
async function startSecondInnings(match) {
  if (isPaused) return;

  const transition = await prisma.match.updateMany({
    where: {
      id: MATCH_ID,
      cycleNumber: match.cycleNumber,
      phase: "INNINGS_BREAK"
    },
    data: {
      phase: "SECOND_INNINGS",
      currentInnings: 2
    }
  });

  if (transition.count === 0) return;

  const updatedMatch = await prisma.match.findUnique({
    where: {
      id: MATCH_ID
    }
  });

  if (updatedMatch) {
    broadcastMatchState(updatedMatch);

    console.log(
      `ODI cycle ${updatedMatch.cycleNumber}: Second innings started. ` +
      `Target: ${updatedMatch.target}`
    );
  }
}

// Start a new ODI without deleting historical records.
async function startNextCycle(match) {
  if (isPaused) return;

  const transition = await prisma.match.updateMany({
    where: {
      id: MATCH_ID,
      cycleNumber: match.cycleNumber,
      phase: "COMPLETED"
    },
    data: {
      cycleNumber: {
        increment: 1
      },
      status: "LIVE",
      phase: "FIRST_INNINGS",
      currentInnings: 1,
      totalRuns: 0,
      wickets: 0,
      legalBalls: 0,
      firstInningsRuns: null,
      firstInningsWickets: null,
      firstInningsLegalBalls: null,
      target: null,
      result: null
    }
  });

  if (transition.count === 0) {
    console.log("Cycle transition skipped because match state changed.");
    return;
  }

  const updatedMatch = await prisma.match.findUnique({
    where: {
      id: MATCH_ID
    }
  });

  if (!updatedMatch) return;

  broadcastMatchState(updatedMatch);

  console.log(`New ODI cycle started: ${updatedMatch.cycleNumber}`);
  console.log("First innings is now LIVE.");
}

// Process one simulator tick.
async function recordNextDemoBall() {
  if (isPaused) return INTERVAL_MS;

  const match = await prisma.match.findUnique({
    where: {
      id: MATCH_ID
    }
  });

  if (!match) {
    throw new Error('The "demo" match does not exist.');
  }

  if (isPaused) return INTERVAL_MS;

  if (match.phase === "INNINGS_BREAK") {
    await startSecondInnings(match);
    return INNINGS_BREAK_MS;
  }

  if (match.phase === "COMPLETED") {
    console.log(
      `ODI cycle ${match.cycleNumber} completed: ${match.result}`
    );

    console.log("Displaying result before starting the next ODI...");

    await new Promise((resolve) => {
      setTimeout(resolve, RESULT_DISPLAY_MS);
    });

    if (!isPaused) {
      await startNextCycle(match);
    }

    return INTERVAL_MS;
  }

  if (match.status !== "LIVE") {
    console.log("Demo match is not LIVE. Skipping delivery.");
    return INTERVAL_MS;
  }

  if (
    match.phase !== "FIRST_INNINGS" &&
    match.phase !== "SECOND_INNINGS"
  ) {
    return INTERVAL_MS;
  }

  if (
    match.wickets >= MAX_WICKETS ||
    match.legalBalls >= MAX_LEGAL_BALLS
  ) {
    console.error("Innings reached its limit but did not transition.");
    return INTERVAL_MS;
  }

  const innings = match.currentInnings;

  const position = await getNextDeliveryPosition(
    MATCH_ID,
    match.cycleNumber,
    innings
  );

  // Check again because the simulator may have been paused
  // while the database was retrieving the next position.
  if (isPaused) return INTERVAL_MS;

  if (position.overNumber >= MAX_OVERS) {
    throw new Error("Maximum ODI overs reached.");
  }

  const delivery = getRandomDelivery();

  const result = await recordBall(MATCH_ID, {
    innings,
    overNumber: position.overNumber,
    deliveryInOver: position.deliveryInOver,
    runs: delivery.runs,
    batterRuns: delivery.batterRuns,
    extraRuns: delivery.extraRuns,
    extraType: delivery.extraType || null,
    isLegal: delivery.isLegal,
    isWicket: delivery.isWicket,
    wicketType: delivery.wicketType || null
  });

  console.log(
    `Cycle ${result.ball.cycleNumber} | ` +
    `Ball #${result.ball.seq} | ` +
    `Innings ${innings} | ` +
    `${position.overNumber}.${position.deliveryInOver} | ` +
    `${delivery.runs} run(s)` +
    `${delivery.isWicket ? ", WICKET!" : ""}` +
    `${!delivery.isLegal ? `, ${delivery.extraType}` : ""}`
  );

  return INTERVAL_MS;
}

// Run simulator ticks sequentially.
async function runSimulatorTick() {
  if (!isStarted || isPaused || isTickRunning) return;

  isTickRunning = true;

  let nextDelay = INTERVAL_MS;

  try {
    nextDelay = await recordNextDemoBall();
  } catch (error) {
    console.error("Demo simulator error:", error.message);
  } finally {
    isTickRunning = false;

    if (isStarted && !isPaused) {
      timer = setTimeout(runSimulatorTick, nextDelay);
    }
  }
}

// Pause automatic deliveries without changing match data.
function pauseDemoMatchSimulator() {
  if (!isStarted) {
    console.log("Demo simulator has not started yet.");
    return;
  }

  if (isPaused) {
    console.log("Demo simulator is already paused.");
    return;
  }

  isPaused = true;

  if (timer) {
    clearTimeout(timer);
    timer = null;
  }

  console.log("Demo simulator PAUSED.");
}

// Resume automatic deliveries.
function resumeDemoMatchSimulator() {
  if (!isStarted) {
    console.log("Demo simulator has not started yet.");
    return;
  }

  if (!isPaused) {
    console.log("Demo simulator is already running.");
    return;
  }

  isPaused = false;

  console.log("Demo simulator RESUMED.");

  // If a tick is still finishing, its finally block
  // will schedule the next tick.
  if (!isTickRunning) {
    void runSimulatorTick();
  }
}

// Report the simulator's current state.
function isDemoMatchSimulatorPaused() {
  return isPaused;
}

// Create or recover the permanent demo match.
async function startDemoMatchSimulator() {
  if (isStarted) return;

  let demoMatch = await prisma.match.findUnique({
    where: {
      id: MATCH_ID
    }
  });

  if (!demoMatch) {
    demoMatch = await prisma.match.create({
      data: {
        id: MATCH_ID,
        title: "Krikbuzz Live Demo",
        status: "LIVE",
        phase: "FIRST_INNINGS",
        cycleNumber: 0,
        currentInnings: 1,
        totalRuns: 0,
        wickets: 0,
        legalBalls: 0
      }
    });
  }

  // Recover old data from the previous non-ODI simulator.
  if (
    demoMatch.phase === "FIRST_INNINGS" &&
    demoMatch.legalBalls >= MAX_LEGAL_BALLS
  ) {
    demoMatch = await prisma.match.update({
      where: {
        id: MATCH_ID
      },
      data: {
        cycleNumber: {
          increment: 1
        },
        status: "LIVE",
        phase: "FIRST_INNINGS",
        currentInnings: 1,
        totalRuns: 0,
        wickets: 0,
        legalBalls: 0,
        firstInningsRuns: null,
        firstInningsWickets: null,
        firstInningsLegalBalls: null,
        target: null,
        result: null
      }
    });

    broadcastMatchState(demoMatch);

    console.log("Legacy demo data preserved. Started a fresh ODI cycle.");
  }

  console.log(`Demo match ready: ${demoMatch.id}`);
  console.log(`Current ODI cycle: ${demoMatch.cycleNumber}`);

  isStarted = true;
  isPaused = false;

  console.log(
    "Automatic ODI simulator started: one delivery every 3 seconds."
  );

  void runSimulatorTick();
}

module.exports = {
  startDemoMatchSimulator,
  pauseDemoMatchSimulator,
  resumeDemoMatchSimulator,
  isDemoMatchSimulatorPaused
};
