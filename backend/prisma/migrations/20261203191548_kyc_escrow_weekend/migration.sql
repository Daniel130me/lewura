/*
  Warnings:

  - You are about to drop the column `agentCommissionPct` on the `Listing` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "AgentStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "EarningStatus" AS ENUM ('EARNED', 'PAID_OUT');

-- AlterEnum
ALTER TYPE "ListingStatus" ADD VALUE 'REREVIEW';

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "agentCode" TEXT,
ADD COLUMN     "agentCommissionKobo" INTEGER,
ADD COLUMN     "agentProfileId" TEXT,
ADD COLUMN     "commissionBase" INTEGER,
ADD COLUMN     "commissionSnapshot" JSONB,
ADD COLUMN     "escrowReleasedAt" TIMESTAMP(3),
ADD COLUMN     "escrowState" TEXT,
ADD COLUMN     "hostPayoutKobo" INTEGER,
ADD COLUMN     "payoutRef" TEXT,
ADD COLUMN     "platformCommissionKobo" INTEGER;

-- AlterTable
ALTER TABLE "Listing" DROP COLUMN "agentCommissionPct",
ADD COLUMN     "blockedRanges" JSONB,
ADD COLUMN     "evidenceDocs" JSONB,
ADD COLUMN     "mediaApproved" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "policyKind" TEXT,
ADD COLUMN     "protoJson" JSONB,
ADD COLUMN     "syncedFromProto" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "weekendPct" INTEGER;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "kycDocLast4" TEXT,
ADD COLUMN     "kycDocType" TEXT,
ADD COLUMN     "kycLegalName" TEXT,
ADD COLUMN     "kycStatus" TEXT NOT NULL DEFAULT 'NONE',
ADD COLUMN     "kycTier" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "kycVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "role" TEXT NOT NULL DEFAULT 'user';

-- CreateTable
CREATE TABLE "PlatformSettings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "platformCommissionPct" INTEGER NOT NULL DEFAULT 30,
    "agentCommissionPct" INTEGER NOT NULL DEFAULT 10,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "status" "AgentStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentListing" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentListing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentEarning" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "amountKobo" INTEGER NOT NULL,
    "status" "EarningStatus" NOT NULL DEFAULT 'EARNED',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentEarning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProtoBooking" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProtoBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProtoWishlist" (
    "userId" TEXT NOT NULL,
    "ids" JSONB NOT NULL,

    CONSTRAINT "ProtoWishlist_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "HostBank" (
    "userId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HostBank_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "KycSubmission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "docNumberHash" TEXT NOT NULL,
    "docLast4" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "dob" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_API',
    "apiResult" JSONB,
    "docCopyName" TEXT,
    "documentRequested" BOOLEAN NOT NULL DEFAULT false,
    "reviewerNote" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KycSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountNumber" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "reviewerNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderApp" (
    "id" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "userId" TEXT,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProviderApp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DemandCapture" (
    "id" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DemandCapture_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AgentProfile_userId_key" ON "AgentProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentProfile_code_key" ON "AgentProfile"("code");

-- CreateIndex
CREATE INDEX "AgentProfile_status_idx" ON "AgentProfile"("status");

-- CreateIndex
CREATE INDEX "AgentListing_listingId_idx" ON "AgentListing"("listingId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentListing_agentId_listingId_key" ON "AgentListing"("agentId", "listingId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentEarning_bookingId_key" ON "AgentEarning"("bookingId");

-- CreateIndex
CREATE INDEX "AgentEarning_agentId_idx" ON "AgentEarning"("agentId");

-- CreateIndex
CREATE INDEX "ProtoBooking_userId_idx" ON "ProtoBooking"("userId");

-- CreateIndex
CREATE INDEX "KycSubmission_userId_idx" ON "KycSubmission"("userId");

-- CreateIndex
CREATE INDEX "KycSubmission_status_idx" ON "KycSubmission"("status");

-- CreateIndex
CREATE INDEX "BankAccount_userId_idx" ON "BankAccount"("userId");

-- CreateIndex
CREATE INDEX "BankAccount_status_idx" ON "BankAccount"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderApp_ref_key" ON "ProviderApp"("ref");

-- CreateIndex
CREATE INDEX "Booking_agentProfileId_idx" ON "Booking"("agentProfileId");

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_agentProfileId_fkey" FOREIGN KEY ("agentProfileId") REFERENCES "AgentProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentProfile" ADD CONSTRAINT "AgentProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentListing" ADD CONSTRAINT "AgentListing_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "AgentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentListing" ADD CONSTRAINT "AgentListing_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentEarning" ADD CONSTRAINT "AgentEarning_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentEarning" ADD CONSTRAINT "AgentEarning_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "AgentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProtoBooking" ADD CONSTRAINT "ProtoBooking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProtoWishlist" ADD CONSTRAINT "ProtoWishlist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HostBank" ADD CONSTRAINT "HostBank_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KycSubmission" ADD CONSTRAINT "KycSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankAccount" ADD CONSTRAINT "BankAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderApp" ADD CONSTRAINT "ProviderApp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
