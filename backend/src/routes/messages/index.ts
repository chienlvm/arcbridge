// src/routes/messages/index.ts
import type { FastifyInstance } from 'fastify'
import { messageService } from '../../services/message.service'
import { ipfsService } from '../../services/ipfs.service'
import { requireAuth } from '../../middleware/auth.middleware'
import { createRateLimit } from '../../middleware/rate-limit.middleware'
import { z } from 'zod'

export async function messageRoutes(app: FastifyInstance) {
  app.register(async (authGroup) => {
    authGroup.addHook('preHandler', requireAuth)

    // POST /api/v1/messages/send
    authGroup.post('/send', { preHandler: createRateLimit('message') }, async (req) => {
      const wallet = (req as any).wallet
      const schema = z.object({
        recipient: z.string(),
        recipientChain: z.string(),
        senderChain: z.string(),
        subject: z.string().optional(),
        contentCid: z.string(),
        arcTxHash: z.string().optional(),
        attachmentIds: z.array(z.string()).optional(),
      })
      const dto = schema.parse(req.body)
      return messageService.create(wallet, dto)
    })

    // POST /api/v1/messages/upload-content
    authGroup.post('/upload-content', async (req) => {
      const { content } = z.object({ content: z.string() }).parse(req.body)
      // Upload as a simple JSON object to IPFS
      const cid = await ipfsService.uploadJson({
        content,
        timestamp: Date.now(),
        type: 'arc_message_v1'
      })
      return { cid }
    })

    // GET /api/v1/messages/conversations
    authGroup.get('/conversations', async (req) => {
      const wallet = (req as any).wallet
      return messageService.getConversations(wallet)
    })

    // GET /api/v1/messages/thread/:contact
    authGroup.get('/thread/:contact', async (req) => {
      const wallet = (req as any).wallet
      const { contact } = z.object({ contact: z.string() }).parse(req.params)
      const schema = z.object({
        page: z.coerce.number().default(1),
        limit: z.coerce.number().default(100),
      })
      const opts = schema.parse(req.query)
      return messageService.getThread(wallet, contact, opts)
    })

    // GET /api/v1/messages/inbox
    authGroup.get('/inbox', async (req) => {
      const wallet = (req as any).wallet
      const schema = z.object({
        page: z.coerce.number().default(1),
        limit: z.coerce.number().default(20),
        unreadOnly: z.coerce.boolean().default(false),
      })
      const opts = schema.parse(req.query)
      return messageService.getInbox(wallet, opts)
    })

    // GET /api/v1/messages/sent
    authGroup.get('/sent', async (req) => {
      const wallet = (req as any).wallet
      const schema = z.object({
        page: z.coerce.number().default(1),
        limit: z.coerce.number().default(20),
      })
      const opts = schema.parse(req.query)
      return messageService.getSent(wallet, opts)
    })

    // GET /api/v1/messages/:id
    authGroup.get('/:id', async (req, reply) => {
      const { id } = z.object({ id: z.string() }).parse(req.params)
      const wallet = (req as any).wallet
      const msg = await messageService.getById(id, wallet)
      if (!msg) return reply.status(404).send({ error: 'Message not found' })
      return msg
    })

    // PATCH /api/v1/messages/:id/read
    authGroup.patch('/:id/read', async (req, reply) => {
      const { id } = z.object({ id: z.string() }).parse(req.params)
      const wallet = (req as any).wallet
      const success = await messageService.markRead(id, wallet)
      if (!success) return reply.status(404).send({ error: 'Message not found' })
      return { success: true }
    })

    // GET /api/v1/messages/content/:cid
    authGroup.get('/content/:cid', async (req) => {
      const { cid } = z.object({ cid: z.string() }).parse(req.params)
      return ipfsService.getContent(cid)
    })
  })
}
