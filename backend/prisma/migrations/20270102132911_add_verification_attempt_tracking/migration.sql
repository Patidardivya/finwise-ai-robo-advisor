-- AlterTable
ALTER TABLE "AccountActionToken" ADD COLUMN     "failedAttempts" INTEGER NOT NULL DEFAULT 0;
