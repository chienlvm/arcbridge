// src/routes/stats.ts
import type { FastifyInstance } from 'fastify'
import { statsService } from '../services/stats.service'

export async function statsRoutes(app: FastifyInstance) {
  // GET /api/v1/stats
  app.get('/', async () => {
    return statsService.getStats()
  })
}
