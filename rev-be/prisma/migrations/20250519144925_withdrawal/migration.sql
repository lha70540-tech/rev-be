-- CreateTable
CREATE TABLE "WithdrawalRequest" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "ownerAddress" TEXT NOT NULL,
    "profit" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "tokenName" TEXT NOT NULL,
    "durationWeeks" INTEGER NOT NULL,
    "unlockDate" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "WithdrawalRequest_ownerAddress_idx" ON "WithdrawalRequest"("ownerAddress");
