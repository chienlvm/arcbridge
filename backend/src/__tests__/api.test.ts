// src/__tests__/api.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import supertest from 'supertest'
import { buildApp } from '../app'

describe('API Endpoints', () => {
  let app: any

  beforeAll(async () => {
    app = await buildApp()
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /health should return 200', async () => {
    const response = await supertest(app.server).get('/health')
    expect(response.status).toBe(200)
    expect(response.body.status).toBe('ok')
  })

  it('GET /api/v1/stats should return stats', async () => {
    const response = await supertest(app.server).get('/api/v1/stats')
    expect(response.status).toBe(200)
    expect(response.body).toHaveProperty('totalVolumeUsdc')
    expect(response.body).toHaveProperty('totalTxCount')
  })

  it('GET /api/v1/auth/nonce should fail without wallet', async () => {
    const response = await supertest(app.server).get('/api/v1/auth/nonce')
    expect(response.status).toBe(400)
  })

  it('GET /api/v1/auth/nonce should return nonce with valid wallet', async () => {
    const wallet = '0x1234567890123456789012345678901234567890'
    const response = await supertest(app.server).get(`/api/v1/auth/nonce?wallet=${wallet}`)
    expect(response.status).toBe(200)
    expect(response.body).toHaveProperty('nonce')
  })
})
