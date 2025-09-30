/*
  Warnings:

  - You are about to drop the column `isRequested` on the `WithdrawalRequest` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Investment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "amount" TEXT NOT NULL,
    "profit" TEXT NOT NULL DEFAULT '0',
    "tokenName" TEXT NOT NULL,
    "dailyInterest" REAL NOT NULL,
    "unlockDate" DATETIME NOT NULL,
    "duration" TEXT NOT NULL,
    "investorAddress" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "userId" INTEGER,
    "isRequested" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Investment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Investment" ("amount", "createdAt", "dailyInterest", "duration", "id", "investorAddress", "profit", "tokenName", "unlockDate", "updatedAt", "userId") SELECT "amount", "createdAt", "dailyInterest", "duration", "id", "investorAddress", "profit", "tokenName", "unlockDate", "updatedAt", "userId" FROM "Investment";
DROP TABLE "Investment";
ALTER TABLE "new_Investment" RENAME TO "Investment";
CREATE INDEX "Investment_investorAddress_idx" ON "Investment"("investorAddress");
CREATE TABLE "new_WithdrawalRequest" (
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
INSERT INTO "new_WithdrawalRequest" ("amount", "createdAt", "durationWeeks", "id", "ownerAddress", "profit", "tokenName", "unlockDate", "updatedAt") SELECT "amount", "createdAt", "durationWeeks", "id", "ownerAddress", "profit", "tokenName", "unlockDate", "updatedAt" FROM "WithdrawalRequest";
DROP TABLE "WithdrawalRequest";
ALTER TABLE "new_WithdrawalRequest" RENAME TO "WithdrawalRequest";
CREATE INDEX "WithdrawalRequest_ownerAddress_idx" ON "WithdrawalRequest"("ownerAddress");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
