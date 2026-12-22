
const prisma = require("../src/config/database");

// Add one sample cricket match to the database
async function main() {
  const match = await prisma.match.upsert({
    where: {
      id: "IND-vs-AUS-2026"
    },
    update: {},
    create: {
      id: "IND-vs-AUS-2026",
      title: "India vs Australia - Live Match",
      status: "LIVE",
      currentInnings: 1,
      totalRuns: 0,
      wickets: 0,
      legalBalls: 0
    }
  });

  console.log("Sample match created successfully:");
  console.log(match);
}

main()
  .catch((error) => {
    console.error("Error creating sample match:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
