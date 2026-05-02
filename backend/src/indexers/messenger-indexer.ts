// src/indexers/messenger-indexer.ts
import { arcWsClient, MESSENGER_ABI } from '../services/arc.service'
import { config } from '../config'
import { prisma } from '../db/client'
import redis from '../redis/client'
import { messageNotifyQueue } from '../queues'

export class MessengerIndexer {
  private unwatch: (() => void) | null = null

  async start() {
    console.log('🔍 MessengerIndexer starting...')

    // Subscribe to MessageSent events
    this.unwatch = arcWsClient.watchContractEvent({
      address: config.MESSENGER_CONTRACT_ADDRESS as `0x${string}`,
      abi: MESSENGER_ABI,
      eventName: 'MessageSent',
      onLogs: async (logs) => {
        for (const log of logs) {
          await this.handleMessageSent(log)
        }
      },
      onError: (err) => {
        console.error('MessengerIndexer error:', err)
        // Reconnect sau 5s
        setTimeout(() => this.start(), 5000)
      },
    })

    console.log('✅ MessengerIndexer watching Arc events')
  }

  private async handleMessageSent(log: any) {
    const { id, sender, recipient, senderChain, recipientChain, contentCID, timestamp } = log.args

    try {
      // Upsert message record (idempotent)
      await prisma.message.upsert({
        where: { onchainId: id },
        create: {
          onchainId: id,
          sender: sender.toLowerCase(),
          senderChain,
          recipient: recipient.toLowerCase(),
          recipientChain,
          contentCid: contentCID,
          arcTxHash: log.transactionHash,
          status: 'CONFIRMED',
        },
        update: {
          status: 'CONFIRMED',
          arcTxHash: log.transactionHash,
        },
      })

      // Queue push notification to recipient
      await messageNotifyQueue.add('notify-confirmed', {
        onchainId: id,
        recipient: recipient.toLowerCase(),
      })

      // Update block cursor
      await redis.set(
        `indexer:block:arc`,
        log.blockNumber.toString()
      )
    } catch (err) {
      console.error('Failed to handle MessageSent:', err)
    }
  }

  stop() {
    this.unwatch?.()
  }
}

export const messengerIndexer = new MessengerIndexer()
