// src/workers/message-notify.worker.ts
import { Worker } from 'bullmq'
import redis from '../redis/client'
import { prisma } from '../db/client'
import { wsEmitNewMessage } from '../websocket/handlers'

export const messageNotifyWorker = new Worker(
  'msg-notify',
  async (job) => {
    if (job.name === 'notify' || job.name === 'notify-confirmed') {
      const { messageId, onchainId, recipient } = job.data
      const where = onchainId ? { onchainId } : { id: messageId }
      
      const msg = await prisma.message.findFirst({
        where,
        select: { id: true, sender: true, subject: true, contentCid: true, senderChain: true },
      })
      
      if (msg) {
        await wsEmitNewMessage(recipient, {
          messageId: msg.id,
          sender: msg.sender,
          preview: msg.subject ?? 'New message',
          senderChain: msg.senderChain,
        })
      }
    }
  },
  { connection: redis, concurrency: 5 }
)

messageNotifyWorker.on('failed', (job, err) => {
  console.error(`MessageNotifyWorker job ${job?.id} failed:`, err.message)
})
