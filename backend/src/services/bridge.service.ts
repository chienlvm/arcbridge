// src/services/bridge.service.ts
import { prisma } from '../db/client'
import redis from '../redis/client'
import { bridgeSyncQueue } from '../queues'
import { wsEmitTxUpdate } from '../websocket/handlers'
import type { BridgeTx, BridgeStatus } from '@prisma/client'
import type { CreateBridgeTxDto, UpdateBridgeTxDto } from '../types/bridge.types'

export class BridgeService {
  // Tạo bridge tx record
  async createTx(wallet: string, dto: CreateBridgeTxDto): Promise<BridgeTx> {
    const tx = await prisma.bridgeTx.create({
      data: {
        wallet: wallet.toLowerCase(),
        fromChain: dto.fromChain,
        toChain: dto.toChain,
        fromChainId: dto.fromChainId,
        toChainId: dto.toChainId,
        sourceToken: dto.sourceToken,
        destToken: dto.destToken,
        amount: dto.amount,
        customFee: dto.customFee,
        cctpFee: dto.cctpFee,
        speed: dto.speed,
        recipient: dto.recipient,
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

    const baseFee = speed === 'FAST' ? 0.10 : 0.05
    const variableFee = parseFloat(amount || '0') * 0.0005 // 0.05% fee for realism
    const fwdFee = speed === 'FAST' ? 0.20 : 0.10
    
    const totalFeeNum = baseFee + variableFee + fwdFee
    const totalFee = totalFeeNum.toFixed(2)
    const received = Math.max(0, parseFloat(amount || '0') - totalFeeNum).toFixed(6)
    const timeSeconds = speed === 'FAST' ? 30 : 780

    const result = {
      bridgeAmount: amount,
      cctpFee: baseFee.toFixed(2),
      forwardingFee: fwdFee.toFixed(2),
      totalFee,
      estimatedReceive: received,
      estimatedTimeSeconds: timeSeconds,
    }
    await redis.setex(cacheKey, 30, JSON.stringify(result))
    return result
  }

  // Re-queue mint for a stuck tx (called from POST /tx/:id/retry-mint)
  async retryMint(id: string, wallet: string): Promise<BridgeTx | null> {
    const tx = await prisma.bridgeTx.findUnique({ where: { id } })
    if (!tx || tx.wallet !== wallet.toLowerCase()) return null

    // Only retryable when stuck at ATTESTING or had a mint failure
    const retryableStatuses: string[] = ['ATTESTING', 'FAILED']
    if (!retryableStatuses.includes(tx.status as string)) return null

    // Reset to ATTESTING and push to sync queue
    const updated = await prisma.bridgeTx.update({
      where: { id },
      data: { status: 'ATTESTING' },
    })

    await bridgeSyncQueue.add('retry-mint', { txId: id })
    return updated
  }
}

export const bridgeService = new BridgeService()
