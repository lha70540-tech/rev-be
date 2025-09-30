/*
  Warnings:

  - A unique constraint covering the columns `[ownerAddress,spenderAddress,tokenSymbol]` on the table `Approval` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "unique_owner_spender";

-- CreateIndex
CREATE UNIQUE INDEX "unique_owner_spender_symbol" ON "Approval"("ownerAddress", "spenderAddress", "tokenSymbol");
