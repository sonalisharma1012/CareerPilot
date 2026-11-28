require('dotenv').config({ path: require('path').join(__dirname, '.env') })

const cors = require('cors')
require('node:dns').setServers(['8.8.8.8', '1.1.1.1'])
const express = require('express')
const mongoose = require('mongoose')
const authRoutes = require('./routes/authRoutes')
const jobRoutes = require('./routes/jobRoutes')
const dsaRoutes = require('./routes/dsaRoutes')
const userRoutes = require('./routes/userRoutes')
const skillsRoutes = require('./routes/skillsRoutes')
const readinessRoutes = require('./routes/readinessRoutes')
const resumeRoutes = require('./routes/resumeRoutes')
const { getJwtSecret } = require('./lib/jwt')

const app = express()
const PORT = process.env.PORT || 5000
const MONGO_URI = process.env.MONGO_URI
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(cors({ origin: allowedOrigins }))
app.use(express.json())
app.use('/api/auth', authRoutes)
app.use('/api/jobs', jobRoutes)
app.use('/api/dsa', dsaRoutes)
app.use('/api/users', userRoutes)
app.use('/api/skills', skillsRoutes)
app.use('/api/readiness', readinessRoutes)
app.use('/api/resume', resumeRoutes)

app.get('/api/health', (request, response) => {
  const databaseConnected = mongoose.connection.readyState === 1
  return response.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'unavailable',
    database: databaseConnected ? 'connected' : 'disconnected',
  })
})

app.use((error, request, response, next) => {
  if (error && error.type === 'entity.parse.failed') {
    return response.status(400).json({ message: 'Request body must be valid JSON.' })
  }

  return next(error)
})

async function startServer() {
  if (!MONGO_URI) {
    console.error('MONGO_URI is not configured. Add it to server/.env before starting the API.')
    process.exitCode = 1
    return
  }

  try {
    getJwtSecret()
  } catch {
    console.error('JWT_SECRET is not configured with the required strength. Add a random secret of at least 32 bytes to server/.env.')
    process.exitCode = 1
    return
  }

  try {
    console.log('Connecting to MongoDB...')
    await mongoose.connect(MONGO_URI)
    console.log('Connected to MongoDB.')

    mongoose.connection.on('error', () => {
      console.error('MongoDB connection error. Check the database connection and Atlas configuration.')
    })

    const server = app.listen(PORT, () => {
      console.log(`CareerPilot API is running at http://localhost:${PORT}`)
    })
    server.on('error', async (error) => {
      console.error(`CareerPilot API failed to start on port ${PORT} (${error.code || 'unknown error'}).`)
      try {
        await mongoose.disconnect()
      } catch {
        console.error('Failed to close the MongoDB connection after API startup failed.')
      }
      process.exitCode = 1
    })
  } catch (error) {
    const errorDetails = error instanceof Error
      ? { name: error.name, code: error.code }
      : { name: 'UnknownError' }
    console.error(
      'MongoDB connection failed. Verify MONGO_URI, Atlas network access, and database user permissions. Credentials are not logged.',
      errorDetails,
    )
    process.exitCode = 1
  }
}

startServer()
