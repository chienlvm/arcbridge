// src/websocket/index.ts
import type { FastifyInstance } from 'fastify'
import { authService } from '../services/auth.service'

// Map: txId → Set of WebSocket connections
export const txSubscriptions = new Map<string, Set<any>>()
// Map: wallet → Set of WebSocket connections
export const inboxSubscriptions = new Map<string, Set<any>>()

export function setupWebSocket(app: FastifyInstance) {
  app.get('/ws', { websocket: true }, (socket) => {
    socket.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString())

        // Verify JWT token
        let wallet: string
        try {
          const payload = authService.verifyToken(msg.token)
          wallet = payload.wallet
        } catch {
          socket.send(JSON.stringify({ type: 'error', message: 'Unauthorized' }))
          return
        }

        if (msg.type === 'subscribe_tx') {
          const subs = txSubscriptions.get(msg.txId) ?? new Set()
          subs.add(socket)
          txSubscriptions.set(msg.txId, subs)
          socket.send(JSON.stringify({ type: 'subscribed', txId: msg.txId }))
        }

        if (msg.type === 'subscribe_inbox') {
          const subs = inboxSubscriptions.get(wallet.toLowerCase()) ?? new Set()
          subs.add(socket)
          inboxSubscriptions.set(wallet.toLowerCase(), subs)
          socket.send(JSON.stringify({ type: 'subscribed_inbox', wallet }))
        }
      } catch {
        socket.send(JSON.stringify({ type: 'error', message: 'Invalid message' }))
      }
    })

    socket.on('close', () => {
      // Cleanup subscriptions
      txSubscriptions.forEach((subs) => subs.delete(socket))
      inboxSubscriptions.forEach((subs) => subs.delete(socket))
    })
  })
}
