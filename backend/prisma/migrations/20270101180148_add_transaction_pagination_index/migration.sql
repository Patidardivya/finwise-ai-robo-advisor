-- CreateIndex
CREATE INDEX "FinanceTransaction_userId_date_createdAt_id_idx" ON "FinanceTransaction"("userId", "date", "createdAt", "id");
