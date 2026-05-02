// src/routes/auth.ts
import type { FastifyInstance } from 'fastify'
import { authService } from '../services/auth.service'
import { z } from 'zod'

export async function authRoutes(app: FastifyInstance) {
  // GET /api/v1/auth/nonce?wallet=0x...
  app.get('/nonce', async (req, reply) => {
    const { wallet } = z.object({ wallet: z.string().regex(/^0x[0-9a-fA-F]{40}$/) }).parse(req.query)
    const nonce = await authService.generateNonce(wallet)
    return { nonce, expiresAt: new Date(Date.now() + 600000).toISOString() }
  })

  // POST /api/v1/auth/verify
  app.post('/verify', async (req, reply) => {
    const { message, signature } = z.object({
      message: z.string(),
      signature: z.string(),
    }).parse(req.body)
    
    try {
      const token = await authService.verifySiwe(message, signature)
      return { token }
    } catch (err: any) {
      return reply.status(401).send({ error: err.message })
    }
  })

  // POST /api/v1/auth/logout
  app.post('/logout', async (req, reply) => {
    // In a real app, you might want to blacklist the JWT in Redis
    return { success: true }
  })
}
