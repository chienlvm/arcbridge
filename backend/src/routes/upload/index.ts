// src/routes/upload/index.ts
import type { FastifyInstance } from 'fastify'
import { ipfsService } from '../../services/ipfs.service'
import { requireAuth } from '../../middleware/auth.middleware'
import { createRateLimit } from '../../middleware/rate-limit.middleware'
import { prisma } from '../../db/client'

export async function uploadRoutes(app: FastifyInstance) {
  app.register(async (authGroup) => {
    authGroup.addHook('preHandler', requireAuth)

    // POST /api/v1/upload
    authGroup.post('/', { preHandler: createRateLimit('upload') }, async (req, reply) => {
      const data = await req.file()
      if (!data) return reply.status(400).send({ error: 'No file uploaded' })

      const buffer = await data.toBuffer()
      const result = await ipfsService.uploadFile(buffer, data.filename, data.mimetype)

      // If it's an attachment, create a record in DB to track it until linked to a message
      const type = (data.fields.type as any)?.value || 'attachment'
      if (type === 'attachment') {
        const attachment = await prisma.attachment.create({
          data: {
            filename: result.filename,
            mimeType: result.mimeType,
            sizeBytes: result.sizeBytes,
            cid: result.cid,
            messageId: '', // Temporary empty, will be linked in POST /messages/send
          },
        })
        return { ...result, id: attachment.id }
      }

      return result
    })
  })
}
