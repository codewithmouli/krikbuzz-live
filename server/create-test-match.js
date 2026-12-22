
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const match = await prisma.match.create({
    data: {
      id: "PREDICTION-WRONG-2026",
      title: "Incorrect Prediction Test Match",
      status: "LIVE"
    }
  });

  console.log("Incorrect prediction test match created:");
  console.log(match);
}

main()
  .catch((error) => {
    console.error("Error:", error);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
