// src/server.ts
import { buildApp } from './app'
import { config } from './config'

async function start() {
  const app = await buildApp()
  
  try {
    await app.listen({ port: config.PORT, host: '0.0.0.0' })
    console.log(`🚀 Server listening on http://localhost:${config.PORT}`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }

  // Graceful shutdown
  const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM']
  signals.forEach((signal) => {
    process.on(signal, async () => {
      console.log(`\nShutting down gracefully (${signal})...`)
      try {
        await app.close()
        process.exit(0)
      } catch (err) {
        console.error('Error during shutdown:', err)
        process.exit(1)
      }
    })
  })
}

start()
