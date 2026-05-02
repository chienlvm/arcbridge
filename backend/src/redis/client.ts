// src/redis/client.ts
import Redis from 'ioredis'
import { config } from '../config'

const redis = new Redis(config.REDIS_URL, {
  maxRetriesPerRequest: null, // Required for BullMQ
})

redis.on('error', (err) => {
  console.error('Redis Error:', err)
})

export default redis
