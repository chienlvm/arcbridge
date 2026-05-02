// src/services/auth.service.ts
import { SiweMessage, generateNonce } from 'siwe'
import jwt from 'jsonwebtoken'
import { config } from '../config'
import redis from '../redis/client'
import { prisma } from '../db/client'
import { REDIS_KEYS } from '../redis/keys'

export class AuthService {
  // Tạo nonce mới, lưu Redis TTL 10 phút
  async generateNonce(wallet: string): Promise<string> {
    const nonce = generateNonce()
    await redis.setex(REDIS_KEYS.AUTH_NONCE(wallet.toLowerCase()), 600, nonce)
    return nonce
  }

  // Verify SIWE message + signature
  async verifySiwe(message: string, signature: string): Promise<string> {
    const siweMessage = new SiweMessage(message)
    const { data, error } = await siweMessage.verify({ signature })

    if (error) throw new Error(`SIWE verification failed: ${error.type}`)

    const wallet = data.address.toLowerCase()
    const storedNonce = await redis.get(REDIS_KEYS.AUTH_NONCE(wallet))

    if (!storedNonce || storedNonce !== data.nonce) {
      throw new Error('Invalid or expired nonce')
    }

    // Xóa nonce đã dùng (one-time use)
    await redis.del(REDIS_KEYS.AUTH_NONCE(wallet))

    // Lưu session DB
    await prisma.session.create({
      data: {
        wallet,
        nonce: data.nonce,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        verified: true,
      },
    })

    // Tạo JWT
    return jwt.sign({ wallet }, config.JWT_SECRET, {
      expiresIn: config.JWT_EXPIRES_IN,
    })
  }

  // Verify JWT (dùng trong middleware)
  verifyToken(token: string): { wallet: string } {
    return jwt.verify(token, config.JWT_SECRET) as { wallet: string }
  }
}

export const authService = new AuthService()
