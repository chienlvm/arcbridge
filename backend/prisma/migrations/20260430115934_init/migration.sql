-- CreateEnum
CREATE TYPE "BridgeSpeed" AS ENUM ('FAST', 'SLOW');

-- CreateEnum
CREATE TYPE "BridgeStatus" AS ENUM ('PENDING', 'SWAPPING_SOURCE', 'APPROVING', 'BURNING', 'ATTESTING', 'MINTING', 'SWAPPING_DEST', 'COMPLETED', 'FAILED', 'RETRYING');

-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('PENDING', 'SUBMITTED', 'CONFIRMED', 'FAILED');

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "wallet" VARCHAR(42) NOT NULL,
    "nonce" VARCHAR(64) NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bridge_txs" (
    "id" TEXT NOT NULL,
    "wallet" VARCHAR(42) NOT NULL,
    "fromChain" VARCHAR(64) NOT NULL,
    "toChain" VARCHAR(64) NOT NULL,
    "fromChainId" INTEGER NOT NULL,
    "toChainId" INTEGER NOT NULL,
    "sourceToken" VARCHAR(16) NOT NULL DEFAULT 'USDC',
    "destToken" VARCHAR(16) NOT NULL DEFAULT 'USDC',
    "amount" DECIMAL(36,18) NOT NULL,
    "destAmount" DECIMAL(36,18),
    "customFee" DECIMAL(36,18) NOT NULL DEFAULT 0,
    "cctpFee" DECIMAL(36,18) NOT NULL DEFAULT 0,
    "receivedAmount" DECIMAL(36,18) NOT NULL DEFAULT 0,
    "speed" "BridgeSpeed" NOT NULL DEFAULT 'FAST',
    "status" "BridgeStatus" NOT NULL DEFAULT 'PENDING',
    "swapSourceTxHash" VARCHAR(66),
    "approveTxHash" VARCHAR(66),
    "burnTxHash" VARCHAR(66),
    "mintTxHash" VARCHAR(66),
    "swapDestTxHash" VARCHAR(66),
    "stepsJson" JSONB,
    "cctpMessageHash" VARCHAR(66),
    "cctpAttestation" TEXT,
    "recipient" VARCHAR(42) NOT NULL,
    "errorMessage" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "bridge_txs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "onchainId" VARCHAR(66),
    "sender" VARCHAR(42) NOT NULL,
    "senderChain" VARCHAR(64) NOT NULL,
    "recipient" VARCHAR(42) NOT NULL,
    "recipientChain" VARCHAR(64) NOT NULL,
    "subject" VARCHAR(256),
    "contentCid" VARCHAR(128) NOT NULL,
    "arcTxHash" VARCHAR(66),
    "status" "MessageStatus" NOT NULL DEFAULT 'PENDING',
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "filename" VARCHAR(256) NOT NULL,
    "mimeType" VARCHAR(128) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "cid" VARCHAR(128) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stats" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "totalVolumeUsdc" DECIMAL(36,6) NOT NULL DEFAULT 0,
    "totalTxCount" BIGINT NOT NULL DEFAULT 0,
    "totalMessageCount" BIGINT NOT NULL DEFAULT 0,
    "chainsSupported" INTEGER NOT NULL DEFAULT 20,
    "avgFinalityMs" INTEGER NOT NULL DEFAULT 900,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "indexer_state" (
    "id" TEXT NOT NULL,
    "lastBlock" BIGINT NOT NULL DEFAULT 0,
    "chainId" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "indexer_state_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sessions_nonce_key" ON "sessions"("nonce");

-- CreateIndex
CREATE INDEX "sessions_wallet_idx" ON "sessions"("wallet");

-- CreateIndex
CREATE INDEX "bridge_txs_wallet_idx" ON "bridge_txs"("wallet");

-- CreateIndex
CREATE INDEX "bridge_txs_status_idx" ON "bridge_txs"("status");

-- CreateIndex
CREATE INDEX "bridge_txs_fromChain_toChain_idx" ON "bridge_txs"("fromChain", "toChain");

-- CreateIndex
CREATE INDEX "bridge_txs_createdAt_idx" ON "bridge_txs"("createdAt");

-- CreateIndex
CREATE INDEX "messages_recipient_idx" ON "messages"("recipient");

-- CreateIndex
CREATE INDEX "messages_sender_idx" ON "messages"("sender");

-- CreateIndex
CREATE INDEX "messages_status_idx" ON "messages"("status");

-- CreateIndex
CREATE INDEX "messages_createdAt_idx" ON "messages"("createdAt");

-- CreateIndex
CREATE INDEX "attachments_messageId_idx" ON "attachments"("messageId");

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
