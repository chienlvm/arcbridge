// src/middleware/rate-limit.middleware.ts
import type { FastifyRequest, FastifyReply } from 'fastify'
import redis from '../redis/client'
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
