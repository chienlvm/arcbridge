// src/workers/bridge-sync.worker.ts
import { Worker } from 'bullmq'
import redis from '../redis/client'
import { statsService } from '../services/stats.service'

export const bridgeSyncWorker = new Worker(
  'bridge-sync',
  async (job) => {
    if (job.name === 'update-stats') {
      await statsService.aggregate()
    }
  },
  {
    connection: redis,
    concurrency: 2,
  }
)

bridgeSyncWorker.on('failed', (job, err) => {
  console.error(`BridgeSyncWorker job ${job?.id} failed:`, err.message)
})
