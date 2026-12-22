
const { PrismaClient } = require("@prisma/client");

// Create one shared Prisma Client instance
const prisma = new PrismaClient();

module.exports = prisma;
