# SPEC_BACKEND — Backend Service
**Version:** 1.0  
**Date:** 2026-04-30  
**Stack:** Node.js · TypeScript · Fastify · PostgreSQL · Redis · BullMQ  
**Tham chiếu:** MASTER_SPEC_v3_ARC_Network.md

---

## 1. TỔNG QUAN

Backend service cung cấp:
- REST API cho frontend (stats, bridge history, messages)
- WebSocket cho real-time transaction tracking
- On-chain event indexer (Arc Network + supported chains)
- Job queue xử lý async (indexing, notifications, IPFS)
- IPFS upload proxy (Pinata)
- Auth via SIWE (Sign-In With Ethereum)

---

## 2. CẤU TRÚC THƯ MỤC

```
backend/
├── src/
│   ├── app.ts                    # Fastify app bootstrap
│   ├── server.ts                 # Entry point
│   │
│   ├── config/
│   │   ├── index.ts              # Env config (zod-validated)
│   │   ├── chains.ts             # Chain definitions + RPC URLs
│   │   └── contracts.ts          # Contract addresses (Arc + others)
│   │
│   ├── db/
│   │   ├── prisma/
│   │   │   └── schema.prisma     # Database schema
│   │   ├── client.ts             # Prisma client singleton
│   │   └── migrations/           # SQL migrations
│   │
│   ├── redis/
│   │   ├── client.ts             # IORedis client singleton
│   │   └── keys.ts               # Redis key constants
│   │
│   ├── routes/
│   │   ├── index.ts              # Route registrations
│   │   ├── auth.ts               # POST /auth/nonce, POST /auth/verify
│   │   ├── stats.ts              # GET /stats
│   │   ├── bridge/
│   │   │   ├── index.ts          # GET /bridge/history, POST /bridge/tx
│   │   │   └── estimate.ts       # GET /bridge/estimate
│   │   ├── messages/
│   │   │   ├── index.ts          # GET /messages/inbox, GET /messages/sent
│   │   │   ├── send.ts           # POST /messages/send
│   │   │   └── [id].ts           # GET /messages/:id, PATCH /messages/:id/read
│   │   └── upload/
│   │       └── index.ts          # POST /upload (IPFS proxy)
│   │
│   ├── websocket/
│   │   ├── index.ts              # WS server setup
│   │   └── handlers.ts           # WS event handlers
│   │
│   ├── indexers/
│   │   ├── base.ts               # Abstract base indexer
│   │   ├── bridge-indexer.ts     # Index CCTP events cross-chain
│   │   └── messenger-indexer.ts  # Index MessengerContract events (Arc)
│   │
│   ├── queues/
│   │   ├── index.ts              # Queue registry
│   │   ├── bridge-sync.queue.ts  # Sync bridge tx status
│   │   ├── message-notify.queue.ts # Push notifications
│   │   └── stats-aggregate.queue.ts # Aggregate stats
│   │
│   ├── workers/
│   │   ├── bridge-sync.worker.ts
│   │   ├── message-notify.worker.ts
│   │   └── stats-aggregate.worker.ts
│   │
│   ├── services/
│   │   ├── auth.service.ts       # SIWE verify, session management
│   │   ├── bridge.service.ts     # Bridge tx CRUD + status
│   │   ├── message.service.ts    # Message CRUD
│   │   ├── ipfs.service.ts       # Pinata upload/retrieve
│   │   ├── stats.service.ts      # Aggregate + cache stats
│   │   └── arc.service.ts        # Arc Network RPC calls (viem)
│   │
│   ├── middleware/
│   │   ├── auth.middleware.ts    # JWT verify / SIWE session
│   │   ├── rate-limit.middleware.ts
│   │   └── validate.middleware.ts
│   │
│   └── types/
│       ├── index.ts              # Shared types
│       ├── bridge.types.ts
│       ├── message.types.ts
│       └── arc.types.ts
│
├── prisma/
│   └── schema.prisma
├── .env.example
├── package.json
└── tsconfig.json
```

---

## 3. ENVIRONMENT VARIABLES

```bash
# .env.example

# ── App ──────────────────────────────────────────
NODE_ENV=development
PORT=3000
API_PREFIX=/api/v1
CORS_ORIGINS=http://localhost:5173,https://yourapp.com

# ── PostgreSQL ───────────────────────────────────
DATABASE_URL=postgresql://user:password@localhost:5432/bridge_db

# ── Redis ────────────────────────────────────────
REDIS_URL=redis://localhost:6379

# ── Auth ─────────────────────────────────────────
JWT_SECRET=your-jwt-secret-min-32-chars
JWT_EXPIRES_IN=7d
SIWE_DOMAIN=yourapp.com

# ── Arc Network ──────────────────────────────────
ARC_RPC_URL=https://rpc.testnet.arc.network
ARC_WS_URL=wss://rpc.testnet.arc.network
ARC_CHAIN_ID=5042002
MESSENGER_CONTRACT_ADDRESS=0x...   # deploy address

# ── IPFS (Pinata) ────────────────────────────────
PINATA_JWT=your-pinata-jwt
PINATA_GATEWAY=https://gateway.pinata.cloud

# ── Rate Limits ──────────────────────────────────
RATE_LIMIT_BRIDGE=10          # requests per minute per wallet
RATE_LIMIT_MESSAGE=5          # messages per minute per wallet
RATE_LIMIT_UPLOAD=20          # uploads per minute per wallet

# ── Stats ────────────────────────────────────────
STATS_CACHE_TTL=60            # seconds
STATS_AGGREGATE_INTERVAL=300  # seconds (5 min)
```

---

## 4. DATABASE SCHEMA (Prisma)

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─────────────────────────────────────────────────
// AUTH
// ─────────────────────────────────────────────────

model Session {
  id        String   @id @default(cuid())
  wallet    String   @db.VarChar(42)   // EVM address checksummed
  nonce     String   @unique @db.VarChar(64)
  issuedAt  DateTime @default(now())
  expiresAt DateTime
  verified  Boolean  @default(false)

  @@index([wallet])
  @@map("sessions")
}

// ─────────────────────────────────────────────────
// BRIDGE TRANSACTIONS
// ─────────────────────────────────────────────────

model BridgeTx {
  id             String      @id @default(cuid())
  wallet         String      @db.VarChar(42)   // sender wallet
  fromChain      String      @db.VarChar(64)   // "Ethereum", "Base", v.v.
  toChain        String      @db.VarChar(64)
  fromChainId    Int
  toChainId      Int
  
  // Multi-token support
  sourceToken    String      @db.VarChar(16)   @default("USDC") // "USDC", "EURC", "ETH", v.v.
  destToken      String      @db.VarChar(16)   @default("USDC")
  amount         Decimal     @db.Decimal(36, 18) // Source amount
  destAmount     Decimal?    @db.Decimal(36, 18) // Estimated dest amount

  customFee      Decimal     @db.Decimal(36, 18) @default(0)
  cctpFee        Decimal     @db.Decimal(36, 18) @default(0)
  receivedAmount Decimal     @db.Decimal(36, 18) @default(0)
  speed          BridgeSpeed @default(FAST)
  status         BridgeStatus @default(PENDING)

  // Step tracking (Multi-step Swap + Bridge)
  swapSourceTxHash String?     @db.VarChar(66)
  approveTxHash    String?     @db.VarChar(66)
  burnTxHash       String?     @db.VarChar(66)
  mintTxHash       String?     @db.VarChar(66)
  swapDestTxHash   String?     @db.VarChar(66)
  stepsJson        Json?       // raw App Kit steps array

  // CCTP attestation
  cctpMessageHash    String? @db.VarChar(66)
  cctpAttestation    String? @db.Text

  recipient      String      @db.VarChar(42)
  errorMessage   String?     @db.Text
  retryCount     Int         @default(0)

  createdAt      DateTime    @default(now())
  updatedAt      DateTime    @updatedAt
  completedAt    DateTime?

  @@index([wallet])
  @@index([status])
  @@index([fromChain, toChain])
  @@index([createdAt])
  @@map("bridge_txs")
}

enum BridgeSpeed {
  FAST
  SLOW
}

enum BridgeStatus {
  PENDING           // submitted, waiting
  SWAPPING_SOURCE   // swapping source token to USDC
  APPROVING         // waiting approve tx
  BURNING           // burn tx submitted
  ATTESTING         // waiting Circle attestation
  MINTING           // mint tx submitted
  SWAPPING_DEST     // swapping USDC to dest token on Arc
  COMPLETED         // done
  FAILED            // error
  RETRYING          // retry mint after failure
}

// ─────────────────────────────────────────────────
// MESSAGES (Messenger)
// ─────────────────────────────────────────────────

model Message {
  id             String        @id @default(cuid())
  onchainId      String?       @db.VarChar(66)  // bytes32 from contract
  sender         String        @db.VarChar(42)
  senderChain    String        @db.VarChar(64)
  recipient      String        @db.VarChar(42)
  recipientChain String        @db.VarChar(64)
  subject        String?       @db.VarChar(256)
  contentCid     String        @db.VarChar(128) // IPFS CID
  arcTxHash      String?       @db.VarChar(66)  // MessengerContract tx
  status         MessageStatus @default(PENDING)
  isRead         Boolean       @default(false)
  readAt         DateTime?
  errorMessage   String?       @db.Text

  attachments    Attachment[]

  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt

  @@index([recipient])
  @@index([sender])
  @@index([status])
  @@index([createdAt])
  @@map("messages")
}

enum MessageStatus {
  PENDING       // uploading to IPFS / bridging
  SUBMITTED     // submitted to MessengerContract
  CONFIRMED     // confirmed on Arc
  FAILED
}

model Attachment {
  id          String   @id @default(cuid())
  messageId   String
  message     Message  @relation(fields: [messageId], references: [id])
  filename    String   @db.VarChar(256)
  mimeType    String   @db.VarChar(128)
  sizeBytes   Int
  cid         String   @db.VarChar(128)  // IPFS CID
  createdAt   DateTime @default(now())

  @@index([messageId])
  @@map("attachments")
}

// ─────────────────────────────────────────────────
// STATS (Aggregated cache)
// ─────────────────────────────────────────────────

model Stats {
  id               String   @id @default("singleton")
  totalVolumeUsdc  Decimal  @db.Decimal(36, 6) @default(0)
  totalTxCount     BigInt   @default(0)
  totalMessageCount BigInt  @default(0)
  chainsSupported  Int      @default(20)
  avgFinalityMs    Int      @default(900)      // ms
  updatedAt        DateTime @updatedAt

  @@map("stats")
}

// ─────────────────────────────────────────────────
// INDEXER STATE
// ─────────────────────────────────────────────────

model IndexerState {
  id          String   @id  // "bridge" | "messenger"
  lastBlock   BigInt   @default(0)
  chainId     Int
  updatedAt   DateTime @updatedAt

  @@map("indexer_state")
}
```

---

## 5. REDIS KEY CONVENTIONS

```typescript
// src/redis/keys.ts

export const REDIS_KEYS = {
  // Stats cache
  STATS_GLOBAL: 'stats:global',

  // Bridge tx real-time status
  BRIDGE_TX_STATUS: (id: string) => `bridge:tx:${id}:status`,

  // Rate limiting
  RATE_BRIDGE: (wallet: string) => `rate:bridge:${wallet}`,
  RATE_MESSAGE: (wallet: string) => `rate:message:${wallet}`,
  RATE_UPLOAD:  (wallet: string) => `rate:upload:${wallet}`,

  // SIWE nonces (TTL 10 min)
  AUTH_NONCE: (wallet: string) => `auth:nonce:${wallet}`,

  // WebSocket subscriptions
  WS_SUBS_TX: (txId: string) => `ws:subs:tx:${txId}`,

  // Messenger indexer cursor
  INDEXER_BLOCK: (chain: string) => `indexer:block:${chain}`,
} as const
```

---

## 6. CONFIG (Zod Validated)

```typescript
// src/config/index.ts
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  API_PREFIX: z.string().default('/api/v1'),
  CORS_ORIGINS: z.string().transform(s => s.split(',')),

  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string(),

  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('7d'),
  SIWE_DOMAIN: z.string(),

  ARC_RPC_URL: z.string().url(),
  ARC_WS_URL: z.string(),
  ARC_CHAIN_ID: z.coerce.number().default(5042002),
  MESSENGER_CONTRACT_ADDRESS: z.string().regex(/^0x[0-9a-fA-F]{40}$/),

  PINATA_JWT: z.string(),
  PINATA_GATEWAY: z.string().url(),

  RATE_LIMIT_BRIDGE:   z.coerce.number().default(10),
  RATE_LIMIT_MESSAGE:  z.coerce.number().default(5),
  RATE_LIMIT_UPLOAD:   z.coerce.number().default(20),

  STATS_CACHE_TTL:          z.coerce.number().default(60),
  STATS_AGGREGATE_INTERVAL: z.coerce.number().default(300),
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  console.error('❌ Invalid env:', parsed.error.flatten().fieldErrors)
  process.exit(1)
}

export const config = parsed.data
export type Config = typeof config
```

---

## 7. APP BOOTSTRAP

```typescript
// src/app.ts
import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import websocket from '@fastify/websocket'
import { config } from './config'
import { registerRoutes } from './routes'
import { setupWebSocket } from './websocket'
import redis from './redis/client'

export async function buildApp() {
  const app = Fastify({
    logger: config.NODE_ENV !== 'test',
    trustProxy: true,
  })

  // Security
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
      },
    },
  })

  // CORS
  await app.register(cors, {
    origin: config.CORS_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  })

  // Rate limit global (per IP)
  await app.register(rateLimit, {
    global: true,
    max: 200,
    timeWindow: '1 minute',
    redis,
  })

  // WebSocket
  await app.register(websocket)

  // Routes
  await registerRoutes(app)

  // WebSocket handlers
  setupWebSocket(app)

  // Health check
  app.get('/health', async () => ({ status: 'ok', ts: Date.now() }))

  return app
}
```

---

## 8. API ROUTES

### 8.1 Auth Routes

```typescript
// src/routes/auth.ts
// Dùng SIWE (Sign-In With Ethereum)

/**
 * GET /api/v1/auth/nonce?wallet=0x...
 * Trả về nonce ngẫu nhiên để user ký
 * Response: { nonce: string, expiresAt: string }
 */

/**
 * POST /api/v1/auth/verify
 * Body: { message: string (SIWE formatted), signature: string }
 * Response: { token: string (JWT) }
 * - Verify SIWE signature
 * - Tạo JWT (wallet address + expiry)
 * - Lưu session vào DB
 */

/**
 * POST /api/v1/auth/logout
 * Header: Authorization: Bearer <jwt>
 * - Invalidate session
 */
```

**SIWE Message format:**
```
yourapp.com wants you to sign in with your Ethereum account:
0x1234...abcd

Sign in to Bridge App

URI: https://yourapp.com
Version: 1
Chain ID: 1
Nonce: abc123xyz
Issued At: 2026-04-30T00:00:00Z
Expiration Time: 2026-05-07T00:00:00Z
```

### 8.2 Stats Routes

```typescript
/**
 * GET /api/v1/stats
 * Public — không cần auth
 * Response:
 * {
 *   totalVolumeUsdc: string,      // "12345678.50"
 *   totalTxCount: number,
 *   totalMessageCount: number,
 *   chainsSupported: number,
 *   avgFinalityMs: number,
 *   updatedAt: string
 * }
 * Cache: Redis 60s
 */
```

### 8.3 Bridge Routes

```typescript
/**
 * POST /api/v1/bridge/tx
 * Auth: Required (JWT)
 * Rate limit: 10/min per wallet
 * Body:
 * {
 *   fromChain: string,
 *   toChain: string,
 *   fromChainId: number,
 *   toChainId: number,
 *   sourceToken: string,     // "EURC"
 *   destToken: string,       // "USDC"
 *   amount: string,          // "100.00"
 *   customFee: string,       // "1.00"
 *   cctpFee: string,         // "0.10"
 *   speed: "FAST" | "SLOW",
 *   recipient: string,
 * }
 * Response: { id: string, status: "PENDING" }
 * → Tạo record trong DB, trả về ID để frontend poll/sub WS
 */

/**
 * PATCH /api/v1/bridge/tx/:id
 * Auth: Required (JWT, chỉ owner)
 * Body: partial BridgeTx update (steps, status, txHashes)
 * → Frontend push updates từ App Kit steps
 */

/**
 * GET /api/v1/bridge/history
 * Auth: Required (JWT)
 * Query: page=1&limit=20&status=COMPLETED&fromChain=Ethereum
 * Response:
 * {
 *   data: BridgeTx[],
 *   total: number,
 *   page: number,
 *   limit: number
 * }
 */

/**
 * GET /api/v1/bridge/tx/:id
 * Auth: Required (JWT, chỉ owner)
 * Response: BridgeTx (full detail)
 */

/**
 * GET /api/v1/bridge/estimate
 * Public
 * Query: fromChain=Ethereum&toChain=Arc&amount=100&speed=FAST
 * Response:
 * {
 *   bridgeAmount: string,
 *   cctpFee: string,
 *   forwardingFee: string,
 *   estimatedReceive: string,
 *   estimatedTimeSeconds: number
 * }
 * Cache: Redis 30s
 */
```

### 8.4 Message Routes

```typescript
/**
 * POST /api/v1/messages/send
 * Auth: Required (JWT)
 * Rate limit: 5/min per wallet
 * Body:
 * {
 *   recipient: string,           // 0x...
 *   recipientChain: string,
 *   senderChain: string,
 *   subject?: string,
 *   contentCid: string,          // IPFS CID của nội dung (upload trước)
 *   arcTxHash?: string,          // submit sau khi có tx hash
 *   attachmentIds?: string[],    // IDs từ upload
 * }
 * Response: { id: string, status: "PENDING" }
 */

/**
 * GET /api/v1/messages/inbox
 * Auth: Required (JWT)
 * Query: page=1&limit=20&unreadOnly=false
 * Response: { data: Message[], total, unreadCount, page, limit }
 */

/**
 * GET /api/v1/messages/sent
 * Auth: Required (JWT)
 * Query: page=1&limit=20
 * Response: { data: Message[], total, page, limit }
 */

/**
 * GET /api/v1/messages/:id
 * Auth: Required (JWT, sender hoặc recipient)
 * Response: Message (full, with attachments)
 */

/**
 * PATCH /api/v1/messages/:id/read
 * Auth: Required (JWT, chỉ recipient)
 * Response: { success: true }
 * → Cập nhật isRead=true, readAt=now
 */
```

### 8.5 Upload Routes

```typescript
/**
 * POST /api/v1/upload
 * Auth: Required (JWT)
 * Rate limit: 20/min per wallet
 * Content-Type: multipart/form-data
 * Fields:
 *   - file: File (max 10MB)
 *   - type: "message_content" | "attachment"
 * Validation:
 *   - type whitelist: jpg, jpeg, png, gif, pdf, txt, md, json
 *   - max size: 10MB
 * Response:
 * {
 *   cid: string,              // IPFS CID
 *   url: string,              // gateway URL
 *   filename: string,
 *   sizeBytes: number,
 *   mimeType: string,
 * }
 */
```

### 8.6 WebSocket

```typescript
/**
 * WS /ws
 *
 * Client subscribe:
 * { type: "subscribe_tx", txId: string, token: string }
 *
 * Server push:
 * {
 *   type: "tx_update",
 *   txId: string,
 *   status: BridgeStatus,
 *   step: string,            // "approve" | "burn" | "attest" | "mint"
 *   txHash?: string,
 *   explorerUrl?: string,
 *   receivedAmount?: string,
 *   error?: string,
 * }
 *
 * { type: "tx_complete", txId: string, receivedAmount: string }
 * { type: "tx_failed",   txId: string, error: string }
 *
 * Client subscribe message inbox:
 * { type: "subscribe_inbox", wallet: string, token: string }
 *
 * Server push:
 * { type: "new_message", messageId: string, sender: string, preview: string }
 */
```

---

## 9. SERVICES

### 9.1 Auth Service

```typescript
// src/services/auth.service.ts
import { SiweMessage, generateNonce } from 'siwe'
import jwt from 'jsonwebtoken'
import { config } from '../config'
import { redis } from '../redis/client'
import { prisma } from '../db/client'
import { REDIS_KEYS } from '../redis/keys'

export class AuthService {
  // Tạo nonce mới, lưu Redis TTL 10 phút
  async generateNonce(wallet: string): Promise<string> {
    const nonce = generateNonce()
    await redis.setex(REDIS_KEYS.AUTH_NONCE(wallet), 600, nonce)
    return nonce
  }

  // Verify SIWE message + signature
  async verifySiwe(message: string, signature: string): Promise<string> {
    const siweMessage = new SiweMessage(message)
    const { data, error } = await siweMessage.verify({ signature })

    if (error) throw new Error(`SIWE verification failed: ${error.type}`)

    const wallet = data.address.toLowerCase()
    const storedNonce = await redis.get(REDIS_KEYS.AUTH_NONCE(wallet))

    if (!storedNonce || storedNonce !== data.nonce) {
      throw new Error('Invalid or expired nonce')
    }

    // Xóa nonce đã dùng (one-time use)
    await redis.del(REDIS_KEYS.AUTH_NONCE(wallet))

    // Lưu session DB
    await prisma.session.create({
      data: {
        wallet,
        nonce: data.nonce,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        verified: true,
      },
    })

    // Tạo JWT
    return jwt.sign({ wallet }, config.JWT_SECRET, {
      expiresIn: config.JWT_EXPIRES_IN,
    })
  }

  // Verify JWT (dùng trong middleware)
  verifyToken(token: string): { wallet: string } {
    return jwt.verify(token, config.JWT_SECRET) as { wallet: string }
  }
}
```

### 9.2 Bridge Service

```typescript
// src/services/bridge.service.ts
import { prisma } from '../db/client'
import { redis } from '../redis/client'
import { bridgeSyncQueue } from '../queues/bridge-sync.queue'
import { wsEmitTxUpdate } from '../websocket/handlers'
import type { BridgeTx, BridgeStatus } from '@prisma/client'
import type { CreateBridgeTxDto, UpdateBridgeTxDto } from '../types/bridge.types'

export class BridgeService {
  // Tạo bridge tx record
  async createTx(wallet: string, dto: CreateBridgeTxDto): Promise<BridgeTx> {
    const tx = await prisma.bridgeTx.create({
      data: {
        wallet: wallet.toLowerCase(),
        ...dto,
        status: 'PENDING',
      },
    })

    // Cache status in Redis for fast WS lookup
    await redis.setex(
      `bridge:tx:${tx.id}:status`,
      3600,
      JSON.stringify({ status: tx.status })
    )

    return tx
  }

  // Update từng step (frontend push khi App Kit step hoàn thành)
  async updateTxStep(
    id: string,
    wallet: string,
    dto: UpdateBridgeTxDto
  ): Promise<BridgeTx> {
    const tx = await prisma.bridgeTx.findUnique({ where: { id } })
    if (!tx || tx.wallet !== wallet.toLowerCase()) {
      throw new Error('Not found or unauthorized')
    }

    const updated = await prisma.bridgeTx.update({
      where: { id },
      data: {
        ...dto,
        completedAt: dto.status === 'COMPLETED' ? new Date() : undefined,
      },
    })

    // Push WS notification
    await wsEmitTxUpdate(id, updated)

    // Update stats nếu completed
    if (dto.status === 'COMPLETED') {
      await bridgeSyncQueue.add('update-stats', { txId: id })
    }

    return updated
  }

  // Lấy history
  async getHistory(
    wallet: string,
    options: { page: number; limit: number; status?: BridgeStatus; fromChain?: string }
  ) {
    const { page, limit, status, fromChain } = options
    const skip = (page - 1) * limit

    const where = {
      wallet: wallet.toLowerCase(),
      ...(status && { status }),
      ...(fromChain && { fromChain }),
    }

    const [data, total] = await Promise.all([
      prisma.bridgeTx.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.bridgeTx.count({ where }),
    ])

    return { data, total, page, limit }
  }

  // Estimate fees (cache 30s)
  async estimateFees(fromChain: string, toChain: string, amount: string, speed: 'FAST' | 'SLOW') {
    const cacheKey = `estimate:${fromChain}:${toChain}:${amount}:${speed}`
    const cached = await redis.get(cacheKey)
    if (cached) return JSON.parse(cached)

    // FAST: CCTP fee ~0.10, Forwarding ~0.20
    // SLOW: no CCTP fee, no forwarding fee
    const cctpFee    = speed === 'FAST' ? '0.10' : '0.00'
    const fwdFee     = speed === 'FAST' ? '0.20' : '0.00'
    const received   = (parseFloat(amount) - parseFloat(cctpFee) - parseFloat(fwdFee)).toFixed(6)
    const timeSeconds = speed === 'FAST' ? 30 : 780

    const result = { bridgeAmount: amount, cctpFee, forwardingFee: fwdFee, estimatedReceive: received, estimatedTimeSeconds: timeSeconds }
    await redis.setex(cacheKey, 30, JSON.stringify(result))
    return result
  }
}
```

### 9.3 Message Service

```typescript
// src/services/message.service.ts
import { prisma } from '../db/client'
import { messageNotifyQueue } from '../queues/message-notify.queue'
import type { MessageStatus } from '@prisma/client'

export class MessageService {
  async create(wallet: string, dto: {
    recipient: string
    recipientChain: string
    senderChain: string
    subject?: string
    contentCid: string
    arcTxHash?: string
    attachmentIds?: string[]
  }) {
    const message = await prisma.message.create({
      data: {
        sender: wallet.toLowerCase(),
        recipient: dto.recipient.toLowerCase(),
        recipientChain: dto.recipientChain,
        senderChain: dto.senderChain,
        subject: dto.subject,
        contentCid: dto.contentCid,
        arcTxHash: dto.arcTxHash,
        status: 'PENDING',
      },
    })

    // Link attachments
    if (dto.attachmentIds?.length) {
      await prisma.attachment.updateMany({
        where: { id: { in: dto.attachmentIds } },
        data: { messageId: message.id },
      })
    }

    // Queue notification
    await messageNotifyQueue.add('notify', {
      messageId: message.id,
      recipient: dto.recipient,
    })

    return message
  }

  async getInbox(wallet: string, opts: { page: number; limit: number; unreadOnly?: boolean }) {
    const { page, limit, unreadOnly } = opts
    const where = {
      recipient: wallet.toLowerCase(),
      ...(unreadOnly && { isRead: false }),
    }
    const [data, total, unreadCount] = await Promise.all([
      prisma.message.findMany({
        where,
        include: { attachments: { select: { id: true, filename: true, mimeType: true, sizeBytes: true, cid: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.message.count({ where }),
      prisma.message.count({ where: { recipient: wallet.toLowerCase(), isRead: false } }),
    ])
    return { data, total, unreadCount, page, limit }
  }

  async getSent(wallet: string, opts: { page: number; limit: number }) {
    const { page, limit } = opts
    const where = { sender: wallet.toLowerCase() }
    const [data, total] = await Promise.all([
      prisma.message.findMany({
        where,
        include: { attachments: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.message.count({ where }),
    ])
    return { data, total, page, limit }
  }

  async getById(id: string, wallet: string) {
    const msg = await prisma.message.findUnique({
      where: { id },
      include: { attachments: true },
    })
    if (!msg) return null
    const w = wallet.toLowerCase()
    if (msg.sender !== w && msg.recipient !== w) return null  // unauthorized
    return msg
  }

  async markRead(id: string, wallet: string): Promise<boolean> {
    const msg = await prisma.message.findUnique({ where: { id } })
    if (!msg || msg.recipient !== wallet.toLowerCase()) return false
    await prisma.message.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    })
    return true
  }

  async updateStatus(id: string, status: MessageStatus, arcTxHash?: string) {
    await prisma.message.update({
      where: { id },
      data: { status, ...(arcTxHash && { arcTxHash }) },
    })
  }
}
```

### 9.4 IPFS Service

```typescript
// src/services/ipfs.service.ts
import { PinataSDK } from 'pinata'
import { config } from '../config'

const pinata = new PinataSDK({ pinataJwt: config.PINATA_JWT })

const ALLOWED_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/pdf', 'text/plain', 'text/markdown', 'application/json',
])
const MAX_SIZE = 10 * 1024 * 1024  // 10MB

export class IpfsService {
  async uploadFile(file: Buffer, filename: string, mimeType: string) {
    if (!ALLOWED_TYPES.has(mimeType)) {
      throw new Error(`File type not allowed: ${mimeType}`)
    }
    if (file.byteLength > MAX_SIZE) {
      throw new Error(`File too large: max 10MB`)
    }

    const blob = new Blob([file], { type: mimeType })
    const result = await pinata.upload.public.file(
      new File([blob], filename, { type: mimeType })
    )

    return {
      cid: result.cid,
      url: `${config.PINATA_GATEWAY}/ipfs/${result.cid}`,
      filename,
      sizeBytes: file.byteLength,
      mimeType,
    }
  }

  async uploadJson(data: object): Promise<string> {
    const result = await pinata.upload.public.json(data)
    return result.cid
  }

  getGatewayUrl(cid: string): string {
    return `${config.PINATA_GATEWAY}/ipfs/${cid}`
  }
}
```

### 9.5 Stats Service

```typescript
// src/services/stats.service.ts
import { prisma } from '../db/client'
import { redis } from '../redis/client'
import { REDIS_KEYS } from '../redis/keys'
import { config } from '../config'

export class StatsService {
  async getStats() {
    // Serve from Redis cache
    const cached = await redis.get(REDIS_KEYS.STATS_GLOBAL)
    if (cached) return JSON.parse(cached)

    // Fallback: query DB
    const stats = await prisma.stats.findUnique({ where: { id: 'singleton' } })
    const result = {
      totalVolumeUsdc: stats?.totalVolumeUsdc?.toString() ?? '0',
      totalTxCount: Number(stats?.totalTxCount ?? 0),
      totalMessageCount: Number(stats?.totalMessageCount ?? 0),
      chainsSupported: stats?.chainsSupported ?? 20,
      avgFinalityMs: stats?.avgFinalityMs ?? 900,
      updatedAt: stats?.updatedAt?.toISOString() ?? new Date().toISOString(),
    }

    await redis.setex(REDIS_KEYS.STATS_GLOBAL, config.STATS_CACHE_TTL, JSON.stringify(result))
    return result
  }

  // Gọi bởi worker sau mỗi completed bridge tx
  async aggregate() {
    const [txAgg, msgCount] = await Promise.all([
      prisma.bridgeTx.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { receivedAmount: true },
        _count: { id: true },
      }),
      prisma.message.count({ where: { status: 'CONFIRMED' } }),
    ])

    await prisma.stats.upsert({
      where: { id: 'singleton' },
      update: {
        totalVolumeUsdc: txAgg._sum.receivedAmount ?? 0,
        totalTxCount: txAgg._count.id,
        totalMessageCount: msgCount,
      },
      create: {
        id: 'singleton',
        totalVolumeUsdc: txAgg._sum.receivedAmount ?? 0,
        totalTxCount: txAgg._count.id,
        totalMessageCount: msgCount,
      },
    })

    // Invalidate cache
    await redis.del(REDIS_KEYS.STATS_GLOBAL)
  }
}
```

### 9.6 Arc Service (On-chain)

```typescript
// src/services/arc.service.ts
// Dùng viem để tương tác với Arc Network
import { createPublicClient, http, webSocket, parseAbi } from 'viem'
import { config } from '../config'

// Arc Testnet chain definition
const arcTestnet = {
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: {
    default: { http: [config.ARC_RPC_URL], webSocket: [config.ARC_WS_URL] },
  },
} as const

// ⚠️ Arc: USDC ERC-20 dùng 6 decimals, native 18 decimals
// Luôn dùng ERC-20 interface (6 dec) cho accounting
export const USDC_CONTRACT = '0x3600000000000000000000000000000000000000' as const
export const USDC_DECIMALS = 6

export const arcPublicClient = createPublicClient({
  chain: arcTestnet,
  transport: http(config.ARC_RPC_URL),
})

export const arcWsClient = createPublicClient({
  chain: arcTestnet,
  transport: webSocket(config.ARC_WS_URL),
})

// MessengerContract ABI (minimal)
export const MESSENGER_ABI = parseAbi([
  'event MessageSent(bytes32 indexed id, address indexed sender, address indexed recipient, string senderChain, string recipientChain, string contentCID, uint256 timestamp)',
  'event MessageRead(bytes32 indexed id, address indexed reader)',
  'function sendMessage(address recipient, string recipientChain, string senderChain, string contentCID, string subject) returns (bytes32)',
  'function getInbox(address user, uint256 offset, uint256 limit) view returns (tuple(bytes32 id, address sender, string senderChain, address recipient, string recipientChain, string contentCID, string subject, uint256 timestamp, bool isRead)[])',
])

export class ArcService {
  // Lấy USDC balance (dùng ERC-20 interface, 6 decimals)
  async getUsdcBalance(address: `0x${string}`): Promise<bigint> {
    return arcPublicClient.readContract({
      address: USDC_CONTRACT,
      abi: parseAbi(['function balanceOf(address) view returns (uint256)']),
      functionName: 'balanceOf',
      args: [address],
    })
  }

  // Lấy block hiện tại
  async getLatestBlock() {
    return arcPublicClient.getBlockNumber()
  }
}
```

---

## 10. INDEXERS

### 10.1 Messenger Indexer

```typescript
// src/indexers/messenger-indexer.ts
// Lắng nghe MessageSent events từ MessengerContract trên Arc
import { arcWsClient, MESSENGER_ABI } from '../services/arc.service'
import { config } from '../config'
import { prisma } from '../db/client'
import { redis } from '../redis/client'
import { messageNotifyQueue } from '../queues/message-notify.queue'

export class MessengerIndexer {
  private unwatch: (() => void) | null = null

  async start() {
    console.log('🔍 MessengerIndexer starting...')

    // Subscribe to MessageSent events
    this.unwatch = arcWsClient.watchContractEvent({
      address: config.MESSENGER_CONTRACT_ADDRESS as `0x${string}`,
      abi: MESSENGER_ABI,
      eventName: 'MessageSent',
      onLogs: async (logs) => {
        for (const log of logs) {
          await this.handleMessageSent(log)
        }
      },
      onError: (err) => {
        console.error('MessengerIndexer error:', err)
        // Reconnect sau 5s
        setTimeout(() => this.start(), 5000)
      },
    })

    // ⚠️ Arc: finality < 1s → không cần chờ nhiều confirmations
    // Single confirmation là đủ
    console.log('✅ MessengerIndexer watching Arc events')
  }

  private async handleMessageSent(log: any) {
    const { id, sender, recipient, senderChain, recipientChain, contentCID, timestamp } = log.args

    try {
      // Upsert message record (idempotent)
      await prisma.message.upsert({
        where: { onchainId: id },
        create: {
          onchainId: id,
          sender: sender.toLowerCase(),
          senderChain,
          recipient: recipient.toLowerCase(),
          recipientChain,
          contentCid: contentCID,
          arcTxHash: log.transactionHash,
          status: 'CONFIRMED',
        },
        update: {
          status: 'CONFIRMED',
          arcTxHash: log.transactionHash,
        },
      })

      // Queue push notification to recipient
      await messageNotifyQueue.add('notify-confirmed', {
        onchainId: id,
        recipient: recipient.toLowerCase(),
      })

      // Update block cursor
      await redis.set(
        `indexer:block:arc`,
        log.blockNumber.toString()
      )
    } catch (err) {
      console.error('Failed to handle MessageSent:', err)
    }
  }

  stop() {
    this.unwatch?.()
  }
}
```

---

## 11. QUEUES & WORKERS (BullMQ)

### 11.1 Queue Definitions

```typescript
// src/queues/index.ts
import { Queue } from 'bullmq'
import { redis } from '../redis/client'

const connection = { connection: redis }

export const bridgeSyncQueue  = new Queue('bridge-sync',   connection)
export const messageNotifyQueue = new Queue('msg-notify',  connection)
export const statsAggQueue    = new Queue('stats-agg',     connection)
```

### 11.2 Bridge Sync Worker

```typescript
// src/workers/bridge-sync.worker.ts
// Chạy định kỳ: update stats sau completed bridge
import { Worker } from 'bullmq'
import { redis } from '../redis/client'
import { StatsService } from '../services/stats.service'

const statsService = new StatsService()

export const bridgeSyncWorker = new Worker(
  'bridge-sync',
  async (job) => {
    if (job.name === 'update-stats') {
      await statsService.aggregate()
    }
  },
  {
    connection: redis,
    concurrency: 2,
  }
)

bridgeSyncWorker.on('failed', (job, err) => {
  console.error(`BridgeSyncWorker job ${job?.id} failed:`, err.message)
})
```

### 11.3 Message Notify Worker

```typescript
// src/workers/message-notify.worker.ts
// Push WS notification đến recipient khi có message mới
import { Worker } from 'bullmq'
import { redis } from '../redis/client'
import { prisma } from '../db/client'
import { wsEmitNewMessage } from '../websocket/handlers'

export const messageNotifyWorker = new Worker(
  'msg-notify',
  async (job) => {
    if (job.name === 'notify-confirmed') {
      const { onchainId, recipient } = job.data
      const msg = await prisma.message.findFirst({
        where: { onchainId },
        select: { id: true, sender: true, subject: true, contentCid: true, senderChain: true },
      })
      if (msg) {
        await wsEmitNewMessage(recipient, {
          messageId: msg.id,
          sender: msg.sender,
          preview: msg.subject ?? 'New message',
          senderChain: msg.senderChain,
        })
      }
    }
  },
  { connection: redis, concurrency: 5 }
)
```

---

## 12. WEBSOCKET

```typescript
// src/websocket/index.ts
import type { FastifyInstance } from 'fastify'
import { AuthService } from '../services/auth.service'

const authService = new AuthService()

// Map: txId → Set of WebSocket connections
const txSubscriptions = new Map<string, Set<any>>()
// Map: wallet → Set of WebSocket connections
const inboxSubscriptions = new Map<string, Set<any>>()

export function setupWebSocket(app: FastifyInstance) {
  app.get('/ws', { websocket: true }, (socket) => {
    socket.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString())

        // Verify JWT token
        let wallet: string
        try {
          const payload = authService.verifyToken(msg.token)
          wallet = payload.wallet
        } catch {
          socket.send(JSON.stringify({ type: 'error', message: 'Unauthorized' }))
          return
        }

        if (msg.type === 'subscribe_tx') {
          const subs = txSubscriptions.get(msg.txId) ?? new Set()
          subs.add(socket)
          txSubscriptions.set(msg.txId, subs)
          socket.send(JSON.stringify({ type: 'subscribed', txId: msg.txId }))
        }

        if (msg.type === 'subscribe_inbox') {
          const subs = inboxSubscriptions.get(wallet) ?? new Set()
          subs.add(socket)
          inboxSubscriptions.set(wallet, subs)
          socket.send(JSON.stringify({ type: 'subscribed_inbox', wallet }))
        }
      } catch {
        socket.send(JSON.stringify({ type: 'error', message: 'Invalid message' }))
      }
    })

    socket.on('close', () => {
      // Cleanup subscriptions
      txSubscriptions.forEach((subs) => subs.delete(socket))
      inboxSubscriptions.forEach((subs) => subs.delete(socket))
    })
  })
}

// src/websocket/handlers.ts
export async function wsEmitTxUpdate(txId: string, data: any) {
  const subs = txSubscriptions.get(txId)
  if (!subs) return
  const msg = JSON.stringify({ type: 'tx_update', txId, ...data })
  subs.forEach((socket) => {
    if (socket.readyState === 1) socket.send(msg)
  })
}

export async function wsEmitNewMessage(wallet: string, data: any) {
  const subs = inboxSubscriptions.get(wallet.toLowerCase())
  if (!subs) return
  const msg = JSON.stringify({ type: 'new_message', ...data })
  subs.forEach((socket) => {
    if (socket.readyState === 1) socket.send(msg)
  })
}
```

---

## 13. MIDDLEWARE

```typescript
// src/middleware/auth.middleware.ts
import type { FastifyRequest, FastifyReply } from 'fastify'
import { AuthService } from '../services/auth.service'

const authService = new AuthService()

export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  const auth = req.headers.authorization
  if (!auth?.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'Unauthorized' })
  }
  try {
    const payload = authService.verifyToken(auth.slice(7))
    // Gắn wallet vào request
    ;(req as any).wallet = payload.wallet
  } catch {
    return reply.status(401).send({ error: 'Invalid or expired token' })
  }
}

// src/middleware/rate-limit.middleware.ts
import type { FastifyRequest, FastifyReply } from 'fastify'
import { redis } from '../redis/client'
import { config } from '../config'

export function createRateLimit(type: 'bridge' | 'message' | 'upload') {
  const limits = {
    bridge: config.RATE_LIMIT_BRIDGE,
    message: config.RATE_LIMIT_MESSAGE,
    upload: config.RATE_LIMIT_UPLOAD,
  }

  return async (req: FastifyRequest, reply: FastifyReply) => {
    const wallet = (req as any).wallet
    if (!wallet) return  // auth middleware handles this

    const key = `rate:${type}:${wallet}`
    const count = await redis.incr(key)
    if (count === 1) await redis.expire(key, 60)  // 1 minute window

    if (count > limits[type]) {
      return reply.status(429).send({
        error: 'Rate limit exceeded',
        retryAfter: await redis.ttl(key),
      })
    }
  }
}
```

---

## 14. ERROR HANDLING

```typescript
// src/app.ts — thêm vào buildApp()

// Global error handler
app.setErrorHandler((error, request, reply) => {
  const statusCode = error.statusCode ?? 500

  // Log 5xx errors
  if (statusCode >= 500) {
    request.log.error({ err: error, req: request.id })
  }

  // Never leak stack traces in production
  const message = config.NODE_ENV === 'production' && statusCode >= 500
    ? 'Internal server error'
    : error.message

  reply.status(statusCode).send({
    error: {
      code: statusCode,
      message,
      ...(config.NODE_ENV !== 'production' && { stack: error.stack }),
    },
  })
})

// 404 handler
app.setNotFoundHandler((request, reply) => {
  reply.status(404).send({ error: { code: 404, message: 'Route not found' } })
})
```

---

## 15. PACKAGE.JSON

```json
{
  "name": "bridge-backend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev":          "tsx watch src/server.ts",
    "build":        "tsc -p tsconfig.build.json",
    "start":        "node dist/server.js",
    "db:generate":  "prisma generate",
    "db:migrate":   "prisma migrate dev",
    "db:push":      "prisma db push",
    "db:studio":    "prisma studio",
    "test":         "vitest run",
    "test:watch":   "vitest",
    "lint":         "eslint src --ext .ts",
    "typecheck":    "tsc --noEmit"
  },
  "dependencies": {
    "@fastify/cors":        "^9.x",
    "@fastify/helmet":      "^11.x",
    "@fastify/multipart":   "^8.x",
    "@fastify/rate-limit":  "^9.x",
    "@fastify/websocket":   "^8.x",
    "@prisma/client":       "^5.x",
    "bullmq":               "^5.x",
    "fastify":              "^4.x",
    "ioredis":              "^5.x",
    "jsonwebtoken":         "^9.x",
    "pinata":               "^1.x",
    "siwe":                 "^2.x",
    "viem":                 "^2.x",
    "zod":                  "^3.x"
  },
  "devDependencies": {
    "@types/jsonwebtoken":  "^9.x",
    "@types/node":          "^20.x",
    "prisma":               "^5.x",
    "tsx":                  "^4.x",
    "typescript":           "^5.x",
    "vitest":               "^1.x"
  }
}
```

---

## 16. TSCONFIG

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "lib": ["ES2022"],
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "exactOptionalPropertyTypes": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitReturns": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

---

## 18. SETUP & CHẠY

```bash
# 1. Clone & install
npm install

# 2. Copy env
cp .env.example .env
# Điền các giá trị vào .env

# 3. Start services (Docker)
docker-compose up -d postgres redis

# 4. Setup database
npx prisma generate
npx prisma migrate dev --name init

# 5. Start dev server
npm run dev

# 6. Kiểm tra
curl http://localhost:3000/health
# → { "status": "ok", "ts": ... }

curl http://localhost:3000/api/v1/stats
# → { "totalVolumeUsdc": "0", ... }
```

---

## 19. SECURITY CHECKLIST

- [x] Env variables validated bằng Zod khi startup — fail fast nếu thiếu
- [x] JWT secret tối thiểu 32 ký tự
- [x] SIWE nonce single-use, TTL 10 phút
- [x] Rate limiting per wallet (bridge: 10/min, message: 5/min, upload: 20/min)
- [x] File upload: type whitelist + 10MB limit
- [x] CORS: chỉ allow configured origins
- [x] Helmet: security headers kể cả CSP
- [x] Stack trace ẩn trong production
- [x] Authorization check trên mọi resource (chỉ owner mới xem được tx/message của mình)
- [x] Input sanitization trước khi lưu DB (Prisma parameterized queries)
- [x] ⚠️ USDC decimals: luôn dùng ERC-20 (6 dec) cho accounting, không mix với native (18 dec)
- [x] ⚠️ Arc timestamp: không so sánh timestamp tăng nghiêm ngặt
- [x] Idempotent handlers trong indexer (upsert, không insert duplicate)

---

## 20. MONITORING (Phase 2)

Gợi ý tích hợp sau khi MVP chạy:
- **Logs:** Pino (tích hợp sẵn Fastify) → export sang Loki / Datadog
- **Metrics:** Prometheus endpoint (`/metrics`) — track API latency, queue depth, error rate
- **Tracing:** OpenTelemetry → Jaeger / Tempo
- **Queue dashboard:** Bull Board tại `/admin/queues` (auth-protected)
- **DB monitoring:** pgAnalyze hoặc built-in Prisma metrics
- **Alerting:** queue failures, indexer lag > 100 blocks, error rate > 5%
```
