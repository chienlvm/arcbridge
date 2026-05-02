// src/middleware/auth.middleware.ts
import type { FastifyRequest, FastifyReply } from 'fastify'
import { authService } from '../services/auth.service'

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
