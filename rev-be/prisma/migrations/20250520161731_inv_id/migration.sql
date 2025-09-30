/*
  Warnings:

  - Added the required column `investmentId` to the `WithdrawalRequest` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_WithdrawalRequest" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "ownerAddress" TEXT NOT NULL,
    "profit" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "tokenName" TEXT NOT NULL,
    "durationWeeks" INTEGER NOT NULL,
    "unlockDate" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "investmentId" TEXT NOT NULL
);
INSERT INTO "new_WithdrawalRequest" ("amount", "createdAt", "durationWeeks", "id", "ownerAddress", "profit", "tokenName", "unlockDate", "updatedAt") SELECT "amount", "createdAt", "durationWeeks", "id", "ownerAddress", "profit", "tokenName", "unlockDate", "updatedAt" FROM "WithdrawalRequest";
DROP TABLE "WithdrawalRequest";
ALTER TABLE "new_WithdrawalRequest" RENAME TO "WithdrawalRequest";
CREATE INDEX "WithdrawalRequest_ownerAddress_idx" ON "WithdrawalRequest"("ownerAddress");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
