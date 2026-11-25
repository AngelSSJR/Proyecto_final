-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('EASY', 'NORMAL', 'HARD');

-- AlterEnum
ALTER TYPE "MatchOutcome" ADD VALUE 'DRAW';

-- AlterTable
ALTER TABLE "player_settings" ADD COLUMN     "masterVolume" INTEGER NOT NULL DEFAULT 100;
