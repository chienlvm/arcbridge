// src/routes/index.ts
import type { FastifyInstance } from 'fastify'
import { config } from '../config'
import { authRoutes } from './auth'
import { statsRoutes } from './stats'
import { bridgeRoutes } from './bridge'
import { messageRoutes } from './messages'
import { uploadRoutes } from './upload'

export async function registerRoutes(app: FastifyInstance) {
  const prefix = config.API_PREFIX

  app.register(authRoutes,    { prefix: `${prefix}/auth` })
  app.register(statsRoutes,   { prefix: `${prefix}/stats` })
  app.register(bridgeRoutes,  { prefix: `${prefix}/bridge` })
  app.register(messageRoutes, { prefix: `${prefix}/messages` })
  app.register(uploadRoutes,  { prefix: `${prefix}/upload` })
}
