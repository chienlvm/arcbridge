// src/__tests__/bridge.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { bridgeService } from '../services/bridge.service'
import { prisma } from '../db/client'

describe('BridgeService', () => {
  const wallet = '0x1234567890123456789012345678901234567890'

  beforeAll(async () => {
    // Cleanup
    await prisma.bridgeTx.deleteMany({ where: { wallet } })
  })

  it('should create a bridge transaction', async () => {
    const dto = {
      fromChain: 'Ethereum',
      toChain: 'Arc',
      fromChainId: 1,
      toChainId: 5042002,
      sourceToken: 'USDC',
      destToken: 'USDC',
      amount: '100',
      customFee: '1',
      cctpFee: '0.1',
      speed: 'FAST' as const,
      recipient: wallet,
    }
    const tx = await bridgeService.createTx(wallet, dto)
    expect(tx.status).toBe('PENDING')
    expect(tx.wallet).toBe(wallet)
  })

  it('should estimate fees correctly', async () => {
    const result = await bridgeService.estimateFees('Ethereum', 'Arc', '100', 'FAST')
    expect(result.cctpFee).toBe('0.10')
    expect(result.forwardingFee).toBe('0.20')
    expect(result.estimatedReceive).toBe('99.700000')
  })
})
