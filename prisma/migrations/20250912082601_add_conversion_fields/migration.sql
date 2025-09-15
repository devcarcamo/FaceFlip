/*
  Warnings:

  - Added the required column `commissionRate` to the `conversions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `orderId` to the `conversions` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_conversions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "affiliateClickId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "commission" REAL NOT NULL,
    "commissionRate" REAL NOT NULL,
    "partnerName" TEXT,
    "customerEmail" TEXT,
    "convertedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "conversions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_conversions" ("affiliateClickId", "amount", "commission", "convertedAt", "id", "userId") SELECT "affiliateClickId", "amount", "commission", "convertedAt", "id", "userId" FROM "conversions";
DROP TABLE "conversions";
ALTER TABLE "new_conversions" RENAME TO "conversions";
CREATE UNIQUE INDEX "conversions_affiliateClickId_orderId_key" ON "conversions"("affiliateClickId", "orderId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
