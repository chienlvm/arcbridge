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
