-- CreateTable
CREATE TABLE "PortfolioSimulation" (
    "id" UUID NOT NULL,
    "riskAssessmentId" UUID NOT NULL,
    "engineVersion" TEXT NOT NULL,
    "allocations" JSONB NOT NULL,
    "totalAllocation" INTEGER NOT NULL,
    "purpose" TEXT NOT NULL,
    "notice" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PortfolioSimulation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PortfolioSimulation_riskAssessmentId_createdAt_idx" ON "PortfolioSimulation"("riskAssessmentId", "createdAt");

-- AddForeignKey
ALTER TABLE "PortfolioSimulation" ADD CONSTRAINT "PortfolioSimulation_riskAssessmentId_fkey" FOREIGN KEY ("riskAssessmentId") REFERENCES "RiskAssessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
