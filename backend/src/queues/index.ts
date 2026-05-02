// src/queues/index.ts
import { Queue } from 'bullmq'
import redis from '../redis/client'

const connection = { connection: redis }

export const bridgeSyncQueue  = new Queue('bridge-sync',   connection)
export const messageNotifyQueue = new Queue('msg-notify',  connection)
export const statsAggQueue    = new Queue('stats-agg',     connection)
