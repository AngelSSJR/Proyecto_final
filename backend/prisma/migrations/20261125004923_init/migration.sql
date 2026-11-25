-- CreateEnum
CREATE TYPE "UnlockType" AS ENUM ('DEFAULT', 'BOSS_DEFEAT', 'COIN_PURCHASE');

-- CreateEnum
CREATE TYPE "ControlScheme" AS ENUM ('WASD_JKLN', 'ARROWS_ASDF');

-- CreateEnum
CREATE TYPE "MatchOutcome" AS ENUM ('VICTORY', 'DEFEAT');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('MATCH_REWARD', 'ACHIEVEMENT_REWARD', 'CHARACTER_PURCHASE', 'STAT_UPGRADE');

-- CreateTable
CREATE TABLE "worlds" (
    "id" SERIAL NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "themeKey" TEXT NOT NULL,

    CONSTRAINT "worlds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stages" (
    "id" SERIAL NOT NULL,
    "worldId" INTEGER NOT NULL,
    "stageNumber" INTEGER NOT NULL,
    "isBoss" BOOLEAN NOT NULL DEFAULT false,
    "enemyName" TEXT NOT NULL,
    "enemySpriteKey" TEXT NOT NULL,
    "enemyHp" INTEGER NOT NULL,
    "enemyAttack" INTEGER NOT NULL,
    "enemyDefense" INTEGER NOT NULL,
    "coinRewardFirstWin" INTEGER NOT NULL,
    "coinRewardRepeat" INTEGER NOT NULL,

    CONSTRAINT "stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "characters" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "spriteKey" TEXT NOT NULL,
    "baseHp" INTEGER NOT NULL,
    "baseAttack" INTEGER NOT NULL,
    "baseDefense" INTEGER NOT NULL,
    "maxUpgradeLevel" INTEGER NOT NULL DEFAULT 5,
    "unlockType" "UnlockType" NOT NULL DEFAULT 'DEFAULT',
    "unlockCost" INTEGER NOT NULL DEFAULT 0,
    "requiredStageId" INTEGER,

    CONSTRAINT "characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "achievements" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "coinReward" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "coins" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_settings" (
    "userId" INTEGER NOT NULL,
    "controlScheme" "ControlScheme" NOT NULL DEFAULT 'WASD_JKLN',
    "musicVolume" INTEGER NOT NULL DEFAULT 80,
    "sfxVolume" INTEGER NOT NULL DEFAULT 100,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "player_settings_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "user_characters" (
    "userId" INTEGER NOT NULL,
    "characterId" INTEGER NOT NULL,
    "hpLevel" INTEGER NOT NULL DEFAULT 0,
    "attackLevel" INTEGER NOT NULL DEFAULT 0,
    "defenseLevel" INTEGER NOT NULL DEFAULT 0,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_characters_pkey" PRIMARY KEY ("userId","characterId")
);

-- CreateTable
CREATE TABLE "user_stage_progress" (
    "userId" INTEGER NOT NULL,
    "stageId" INTEGER NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "victoriesCount" INTEGER NOT NULL DEFAULT 0,
    "bestTimeSeconds" INTEGER,
    "firstCompletedAt" TIMESTAMP(3),

    CONSTRAINT "user_stage_progress_pkey" PRIMARY KEY ("userId","stageId")
);

-- CreateTable
CREATE TABLE "user_achievements" (
    "userId" INTEGER NOT NULL,
    "achievementId" INTEGER NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_achievements_pkey" PRIMARY KEY ("userId","achievementId")
);

-- CreateTable
CREATE TABLE "match_results" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "stageId" INTEGER NOT NULL,
    "characterId" INTEGER NOT NULL,
    "outcome" "MatchOutcome" NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "coinsEarned" INTEGER NOT NULL DEFAULT 0,
    "playedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coin_transactions" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "matchResultId" INTEGER,
    "amount" INTEGER NOT NULL,
    "type" "TransactionType" NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coin_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "worlds_orderIndex_key" ON "worlds"("orderIndex");

-- CreateIndex
CREATE UNIQUE INDEX "stages_worldId_stageNumber_key" ON "stages"("worldId", "stageNumber");

-- CreateIndex
CREATE UNIQUE INDEX "characters_name_key" ON "characters"("name");

-- CreateIndex
CREATE UNIQUE INDEX "characters_spriteKey_key" ON "characters"("spriteKey");

-- CreateIndex
CREATE UNIQUE INDEX "achievements_code_key" ON "achievements"("code");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "match_results_userId_playedAt_idx" ON "match_results"("userId", "playedAt");

-- CreateIndex
CREATE UNIQUE INDEX "coin_transactions_matchResultId_key" ON "coin_transactions"("matchResultId");

-- CreateIndex
CREATE INDEX "coin_transactions_userId_createdAt_idx" ON "coin_transactions"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "stages" ADD CONSTRAINT "stages_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "characters" ADD CONSTRAINT "characters_requiredStageId_fkey" FOREIGN KEY ("requiredStageId") REFERENCES "stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_settings" ADD CONSTRAINT "player_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_characters" ADD CONSTRAINT "user_characters_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_characters" ADD CONSTRAINT "user_characters_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_stage_progress" ADD CONSTRAINT "user_stage_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_stage_progress" ADD CONSTRAINT "user_stage_progress_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "stages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "achievements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "characters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_matchResultId_fkey" FOREIGN KEY ("matchResultId") REFERENCES "match_results"("id") ON DELETE SET NULL ON UPDATE CASCADE;
