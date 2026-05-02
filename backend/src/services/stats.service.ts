// src/services/stats.service.ts
import { prisma } from '../db/client'
import redis from '../redis/client'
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

export const statsService = new StatsService()
