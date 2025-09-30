/*
  Warnings:

  - You are about to alter the column `investmentId` on the `WithdrawalRequest` table. The data in that column could be lost. The data in that column will be cast from `String` to `Int`.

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
    "investmentId" INTEGER NOT NULL
);
INSERT INTO "new_WithdrawalRequest" ("amount", "createdAt", "durationWeeks", "id", "investmentId", "ownerAddress", "profit", "tokenName", "unlockDate", "updatedAt") SELECT "amount", "createdAt", "durationWeeks", "id", "investmentId", "ownerAddress", "profit", "tokenName", "unlockDate", "updatedAt" FROM "WithdrawalRequest";
DROP TABLE "WithdrawalRequest";
ALTER TABLE "new_WithdrawalRequest" RENAME TO "WithdrawalRequest";
CREATE INDEX "WithdrawalRequest_ownerAddress_idx" ON "WithdrawalRequest"("ownerAddress");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
