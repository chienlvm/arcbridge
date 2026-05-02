// src/config/index.ts
import { z } from 'zod'
import dotenv from 'dotenv'

dotenv.config()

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
  PINATA_GATEWAY_TOKEN: z.string().optional(),

  RATE_LIMIT_BRIDGE:   z.coerce.number().default(10),
  RATE_LIMIT_MESSAGE:  z.coerce.number().default(5),
  RATE_LIMIT_UPLOAD:   z.coerce.number().default(20),

  STATS_CACHE_TTL:          z.coerce.number().default(60),
  STATS_AGGREGATE_INTERVAL: z.coerce.number().default(300),
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  console.error('❌ Invalid env:', JSON.stringify(parsed.error.flatten().fieldErrors, null, 2))
  process.exit(1)
}

export const config = parsed.data
export type Config = typeof config
