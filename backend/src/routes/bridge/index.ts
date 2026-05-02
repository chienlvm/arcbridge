// src/routes/bridge/index.ts
import type { FastifyInstance } from 'fastify'
import { bridgeService } from '../../services/bridge.service'
import { requireAuth } from '../../middleware/auth.middleware'
import { createRateLimit } from '../../middleware/rate-limit.middleware'
import { z } from 'zod'

export async function bridgeRoutes(app: FastifyInstance) {
  // Estimate fees
  app.get('/estimate', async (req) => {
    const schema = z.object({
      fromChain: z.string(),
      toChain: z.string(),
      amount: z.string(),
      speed: z.enum(['FAST', 'SLOW']).default('FAST'),
    })
    const { fromChain, toChain, amount, speed } = schema.parse(req.query)
    return bridgeService.estimateFees(fromChain, toChain, amount, speed)
  })

  // Authenticated routes
  app.register(async (authGroup) => {
    authGroup.addHook('preHandler', requireAuth)

    // POST /api/v1/bridge/tx
    authGroup.post('/tx', { preHandler: createRateLimit('bridge') }, async (req) => {
      const wallet = (req as any).wallet
      const schema = z.object({
        fromChain: z.string(),
        toChain: z.string(),
        fromChainId: z.coerce.number(),
        toChainId: z.coerce.number(),
        sourceToken: z.string(),
        destToken: z.string(),
        amount: z.string(),
        customFee: z.string(),
        cctpFee: z.string(),
        speed: z.enum(['FAST', 'SLOW']),
        recipient: z.string(),
      })
      const dto = schema.parse(req.body)
      return bridgeService.createTx(wallet, dto)
    })

    // PATCH /api/v1/bridge/tx/:id
    authGroup.patch('/tx/:id', async (req) => {
      const { id } = z.object({ id: z.string() }).parse(req.params)
      const wallet = (req as any).wallet
      const dto = req.body as any // Partial update
      return bridgeService.updateTxStep(id, wallet, dto)
    })

    // POST /api/v1/bridge/tx/:id/retry-mint
    authGroup.post('/tx/:id/retry-mint', async (req, reply) => {
      const { id } = z.object({ id: z.string() }).parse(req.params)
      const wallet = (req as any).wallet
      const result = await bridgeService.retryMint(id, wallet)
      if (!result) return reply.status(404).send({ error: 'Tx not found or not retryable' })
      return { success: true, status: result.status }
    })

    // GET /api/v1/bridge/history
    authGroup.get('/history', async (req) => {
      const wallet = (req as any).wallet
      const schema = z.object({
        page: z.coerce.number().default(1),
        limit: z.coerce.number().default(20),
        status: z.any().optional(), // BridgeStatus enum
        fromChain: z.string().optional(),
      })
      const options = schema.parse(req.query)
      return bridgeService.getHistory(wallet, options)
    })
  })
}
