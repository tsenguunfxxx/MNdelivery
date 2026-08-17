-- AlterTable
ALTER TABLE "Delivery" DROP COLUMN "otpAttempts",
DROP COLUMN "otpCodeHash",
DROP COLUMN "otpExpiresAt";

-- AlterTable
ALTER TABLE "Order" ALTER COLUMN "paymentMethod" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Payment" ALTER COLUMN "method" DROP NOT NULL;

-- CreateTable
CREATE TABLE "DriverSettlement" (
    "id" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "periodYear" INTEGER NOT NULL,
    "periodMonth" INTEGER NOT NULL,
    "deliveryCount" INTEGER NOT NULL,
    "cashCollected" INTEGER NOT NULL,
    "driverEarning" INTEGER NOT NULL,
    "amountDue" INTEGER NOT NULL,
    "paidAmount" INTEGER NOT NULL,
    "note" TEXT,
    "settledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DriverSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopSettlement" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "periodYear" INTEGER NOT NULL,
    "periodMonth" INTEGER NOT NULL,
    "orderCount" INTEGER NOT NULL,
    "salesAmount" INTEGER NOT NULL,
    "deliveryFees" INTEGER NOT NULL,
    "paidAmount" INTEGER NOT NULL,
    "reference" TEXT,
    "note" TEXT,
    "settledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DriverSettlement_periodYear_periodMonth_idx" ON "DriverSettlement"("periodYear", "periodMonth");

-- CreateIndex
CREATE UNIQUE INDEX "DriverSettlement_driverId_periodYear_periodMonth_key" ON "DriverSettlement"("driverId", "periodYear", "periodMonth");

-- CreateIndex
CREATE INDEX "ShopSettlement_periodYear_periodMonth_idx" ON "ShopSettlement"("periodYear", "periodMonth");

-- CreateIndex
CREATE UNIQUE INDEX "ShopSettlement_shopId_periodYear_periodMonth_key" ON "ShopSettlement"("shopId", "periodYear", "periodMonth");

-- AddForeignKey
ALTER TABLE "DriverSettlement" ADD CONSTRAINT "DriverSettlement_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriverSettlement" ADD CONSTRAINT "DriverSettlement_settledById_fkey" FOREIGN KEY ("settledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopSettlement" ADD CONSTRAINT "ShopSettlement_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopSettlement" ADD CONSTRAINT "ShopSettlement_settledById_fkey" FOREIGN KEY ("settledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

