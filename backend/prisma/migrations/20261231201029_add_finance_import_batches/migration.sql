-- CreateTable
CREATE TABLE "FinanceImportBatch" (
    "userId" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "payloadHash" CHAR(64) NOT NULL,
    "importedCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinanceImportBatch_pkey" PRIMARY KEY ("userId","requestId")
);

-- CreateIndex
CREATE INDEX "FinanceImportBatch_userId_createdAt_idx" ON "FinanceImportBatch"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "FinanceImportBatch" ADD CONSTRAINT "FinanceImportBatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
