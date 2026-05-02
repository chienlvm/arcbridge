// src/websocket/handlers.ts
import { txSubscriptions, inboxSubscriptions } from './index'

export async function wsEmitTxUpdate(txId: string, data: any) {
  const subs = txSubscriptions.get(txId)
  if (!subs) return
  const msg = JSON.stringify({ type: 'bridge_update', txId, ...data })
  subs.forEach((socket) => {
    if (socket.readyState === 1) socket.send(msg)
  })
}

export async function wsEmitNewMessage(wallet: string, data: any) {
  const subs = inboxSubscriptions.get(wallet.toLowerCase())
  if (!subs) return
  const msg = JSON.stringify({ type: 'new_message', ...data })
  subs.forEach((socket) => {
    if (socket.readyState === 1) socket.send(msg)
  })
}
