import { prisma } from "./database.js";

async function testConnection(): Promise<void> {
  try {
    await prisma.$connect();
    console.log("Conexión exitosa con PostgreSQL mediante Prisma");
  } catch (error) {
    console.error("Error al conectar con PostgreSQL:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

testConnection();
