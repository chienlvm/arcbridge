// src/app.ts
import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import websocket from '@fastify/websocket'
import multipart from '@fastify/multipart'
import { config } from './config'
import { registerRoutes } from './routes'
import { setupWebSocket } from './websocket'
import redis from './redis/client'

export async function buildApp() {
  const app = Fastify({
    logger: config.NODE_ENV === 'development' ? {
      transport: {
        target: 'pino-pretty',
        options: {
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname',
          colorize: true
        }
      }
    } : config.NODE_ENV !== 'test',
    trustProxy: true,
  })

  // Security
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
      },
    },
  })

  // CORS
  await app.register(cors, {
    origin: config.CORS_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  })

  // Rate limit global (per IP)
  await app.register(rateLimit, {
    global: true,
    max: 200,
    timeWindow: '1 minute',
    redis,
  })

  // Multipart for file uploads
  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB
    },
  })

  // WebSocket
  await app.register(websocket)

  // Global error handler
  app.setErrorHandler((error, request, reply) => {
    const statusCode = error.statusCode ?? 
      (error.constructor.name === 'ZodError' ? 400 : 500)

    if (statusCode >= 500) {
      request.log.error({ err: error, req: request.id })
    }

    const message = config.NODE_ENV === 'production' && statusCode >= 500
      ? 'Internal server error'
      : error.message

    reply.status(statusCode).send({
      error: {
        code: statusCode,
        message,
        ...(config.NODE_ENV !== 'production' && { stack: error.stack }),
        ...(error.constructor.name === 'ZodError' && { details: (error as any).flatten().fieldErrors }),
      },
    })
  })

  // 404 handler
  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({ error: { code: 404, message: 'Route not found' } })
  })

  // Routes
  await registerRoutes(app)

  // WebSocket handlers
  setupWebSocket(app)

  // Health check
  app.get('/health', async () => ({ status: 'ok', ts: Date.now() }))

  return app
}
