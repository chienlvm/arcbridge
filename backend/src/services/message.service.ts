// src/services/message.service.ts
import { prisma } from '../db/client'
import { messageNotifyQueue } from '../queues'
import type { MessageStatus } from '@prisma/client'

export class MessageService {
  async create(wallet: string, dto: {
    recipient: string
    recipientChain: string
    senderChain: string
    subject?: string
    contentCid: string
    arcTxHash?: string
    attachmentIds?: string[]
  }) {
    const message = await prisma.message.create({
      data: {
        sender: wallet.toLowerCase(),
        recipient: dto.recipient.toLowerCase(),
        recipientChain: dto.recipientChain,
        senderChain: dto.senderChain,
        subject: dto.subject,
        contentCid: dto.contentCid,
        arcTxHash: dto.arcTxHash,
        status: 'PENDING',
      },
    })

    // Link attachments
    if (dto.attachmentIds?.length) {
      await prisma.attachment.updateMany({
        where: { id: { in: dto.attachmentIds } },
        data: { messageId: message.id },
      })
    }

    // Queue notification
    await messageNotifyQueue.add('notify', {
      messageId: message.id,
      recipient: dto.recipient,
    })

    return message
  }

  async getConversations(wallet: string) {
    const w = wallet.toLowerCase();
    // Get all messages where user is sender or recipient
    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { sender: w },
          { recipient: w }
        ]
      },
      orderBy: { createdAt: 'desc' },
    });

    // Group by the "other" person in the conversation
    const conversationMap = new Map<string, any>();

    for (const msg of messages) {
      const other = msg.sender === w ? msg.recipient : msg.sender;
      if (!conversationMap.has(other)) {
        conversationMap.set(other, {
          contact: other,
          lastMessage: msg,
          unreadCount: (msg.recipient === w && !msg.isRead) ? 1 : 0
        });
      } else if (msg.recipient === w && !msg.isRead) {
        conversationMap.get(other).unreadCount++;
      }
    }

    return Array.from(conversationMap.values());
  }

  async getThread(wallet: string, contact: string, opts: { page: number; limit: number }) {
    const w = wallet.toLowerCase();
    const c = contact.toLowerCase();
    const { page, limit } = opts;

    const where = {
      OR: [
        { sender: w, recipient: c },
        { sender: c, recipient: w }
      ]
    };

    const [data, total] = await Promise.all([
      prisma.message.findMany({
        where,
        include: { attachments: true },
        orderBy: { createdAt: 'asc' }, // Threads are usually chronological
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.message.count({ where }),
    ]);

    // Mark messages from contact to user as read
    await prisma.message.updateMany({
      where: {
        sender: c,
        recipient: w,
        isRead: false
      },
      data: {
        isRead: true,
        readAt: new Date()
      }
    });

    return { data, total, page, limit };
  }

  async getInbox(wallet: string, opts: { page: number; limit: number; unreadOnly?: boolean }) {
    const { page, limit, unreadOnly } = opts
    const where = {
      recipient: wallet.toLowerCase(),
      ...(unreadOnly && { isRead: false }),
    }
    const [data, total, unreadCount] = await Promise.all([
      prisma.message.findMany({
        where,
        include: { attachments: { select: { id: true, filename: true, mimeType: true, sizeBytes: true, cid: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.message.count({ where }),
      prisma.message.count({ where: { recipient: wallet.toLowerCase(), isRead: false } }),
    ])
    return { data, total, unreadCount, page, limit }
  }

  async getSent(wallet: string, opts: { page: number; limit: number }) {
    const { page, limit } = opts
    const where = { sender: wallet.toLowerCase() }
    const [data, total] = await Promise.all([
      prisma.message.findMany({
        where,
        include: { attachments: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.message.count({ where }),
    ])
    return { data, total, page, limit }
  }

  async getById(id: string, wallet: string) {
    const msg = await prisma.message.findUnique({
      where: { id },
      include: { attachments: true },
    })
    if (!msg) return null
    const w = wallet.toLowerCase()
    if (msg.sender !== w && msg.recipient !== w) return null  // unauthorized
    return msg
  }

  async markRead(id: string, wallet: string): Promise<boolean> {
    const msg = await prisma.message.findUnique({ where: { id } })
    if (!msg || msg.recipient !== wallet.toLowerCase()) return false
    await prisma.message.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    })
    return true
  }

  async updateStatus(id: string, status: MessageStatus, arcTxHash?: string) {
    await prisma.message.update({
      where: { id },
      data: { status, ...(arcTxHash && { arcTxHash }) },
    })
  }
}

export const messageService = new MessageService()
