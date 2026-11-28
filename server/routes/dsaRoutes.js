const express = require('express')
const mongoose = require('mongoose')
const requireAuth = require('../middleware/requireAuth')
const DsaProgress = require('../models/DsaProgress')

const router = express.Router()
const STATUSES = new Set(['To Do', 'Attempted', 'Solved'])
const DSA_FIELDS = new Set([
  'problemTitle',
  'platform',
  'difficulty',
  'status',
  'topic',
  'solved',
  'dateSolved',
  'problemUrl',
  'notes',
])
const DIFFICULTIES = new Set(['Easy', 'Medium', 'Hard'])
const REQUIRED_FIELDS = ['problemTitle', 'platform', 'difficulty', 'topic']
const STRING_LIMITS = {
  problemTitle: 200,
  platform: 100,
  topic: 100,
  problemUrl: 2048,
  notes: 5000,
}

function validateDsaInput(body, { partial = false } = {}) {
  const errors = []
  const data = {}

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { data, errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] }
  }

  for (const field of Object.keys(body)) {
    if (!DSA_FIELDS.has(field)) {
      errors.push({ field, message: 'This field is not allowed.' })
    }
  }

  for (const field of REQUIRED_FIELDS) {
    if (!partial || Object.hasOwn(body, field)) {
      if (typeof body[field] !== 'string' || !body[field].trim()) {
        errors.push({ field, message: `${field} is required and must be text.` })
      } else if (field === 'difficulty' && !DIFFICULTIES.has(body[field])) {
        errors.push({ field, message: 'difficulty must be Easy, Medium, or Hard.' })
      } else if (field !== 'difficulty' && body[field].trim().length > STRING_LIMITS[field]) {
        errors.push({ field, message: `${field} must be ${STRING_LIMITS[field]} characters or fewer.` })
      } else {
        data[field] = field === 'difficulty' ? body[field] : body[field].trim()
      }
    }
  }

  if (Object.hasOwn(body, 'status')) {
    if (typeof body.status !== 'string' || !STATUSES.has(body.status)) {
      errors.push({ field: 'status', message: 'status must be To Do, Attempted, or Solved.' })
    } else {
      data.status = body.status
      data.solved = body.status === 'Solved'
    }
  }

  if (Object.hasOwn(body, 'solved')) {
    if (typeof body.solved !== 'boolean') {
      errors.push({ field: 'solved', message: 'solved must be a boolean.' })
    } else {
      data.solved = body.solved
      if (!Object.hasOwn(body, 'status')) {
        data.status = body.solved ? 'Solved' : 'To Do'
      }
    }
  }

  if (
    Object.hasOwn(body, 'status')
    && Object.hasOwn(body, 'solved')
    && body.solved !== (body.status === 'Solved')
  ) {
    errors.push({ field: 'status', message: 'status and solved must describe the same progress state.' })
  }

  if (!partial && !Object.hasOwn(data, 'status')) {
    data.status = data.solved ? 'Solved' : 'To Do'
  }

  if (Object.hasOwn(body, 'dateSolved')) {
    if (body.dateSolved === null) {
      data.dateSolved = null
    } else if (typeof body.dateSolved !== 'string' || !body.dateSolved.trim()) {
      errors.push({ field: 'dateSolved', message: 'dateSolved must be a valid date string or null.' })
    } else {
      const dateValue = body.dateSolved.trim()
      const dateOnly = dateValue.slice(0, 10)
      const isSupportedDateFormat = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(dateValue)
      const calendarDate = new Date(`${dateOnly}T00:00:00.000Z`)
      const date = new Date(dateValue)
      if (
        !isSupportedDateFormat
        || Number.isNaN(date.getTime())
        || Number.isNaN(calendarDate.getTime())
        || calendarDate.toISOString().slice(0, 10) !== dateOnly
      ) {
        errors.push({ field: 'dateSolved', message: 'dateSolved must be a valid date string or null.' })
      } else {
        data.dateSolved = date
      }
    }
  }

  for (const field of ['problemUrl', 'notes']) {
    if (Object.hasOwn(body, field)) {
      if (typeof body[field] !== 'string') {
        errors.push({ field, message: `${field} must be text.` })
        continue
      }

      const value = body[field].trim()
      if (value.length > STRING_LIMITS[field]) {
        errors.push({ field, message: `${field} must be ${STRING_LIMITS[field]} characters or fewer.` })
      } else if (field === 'problemUrl' && value) {
        try {
          const url = new URL(value)
          if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            throw new Error('Unsupported URL protocol.')
          }
          data[field] = value
        } catch {
          errors.push({ field, message: 'problemUrl must be a valid HTTP or HTTPS URL.' })
        }
      } else {
        data[field] = value
      }
    }
  }

  if (partial && Object.keys(body).length === 0) {
    errors.push({ field: 'body', message: 'Provide at least one field to update.' })
  }

  return { data, errors }
}

function sendValidationErrors(response, errors) {
  if (errors.length === 0) {
    return false
  }

  response.status(400).json({
    message: 'Please check the submitted details.',
    errors,
  })
  return true
}

function validDsaId(request, response, next) {
  if (!mongoose.isObjectIdOrHexString(request.params.id)) {
    response.status(400).json({ message: 'A valid DSA progress ID is required.' })
    return
  }
  return next()
}

function publicDsaProgress(entry) {
  const status = STATUSES.has(entry.status)
    ? entry.status
    : entry.solved ? 'Solved' : 'To Do'
  return {
    id: entry.id,
    problemTitle: entry.problemTitle,
    platform: entry.platform,
    difficulty: entry.difficulty,
    status,
    topic: entry.topic,
    solved: status === 'Solved',
    dateSolved: entry.dateSolved,
    problemUrl: entry.problemUrl,
    notes: entry.notes,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  }
}

function logDsaError(action, error) {
  console.error(`${action} request failed.`, {
    name: error instanceof Error ? error.name : 'UnknownError',
    code: error && typeof error === 'object' ? error.code : undefined,
  })
}

router.use(requireAuth)

router.post('/', async (request, response) => {
  const { data, errors } = validateDsaInput(request.body)
  if (sendValidationErrors(response, errors)) {
    return
  }

  try {
    const duplicate = await DsaProgress.findOne({
      user: request.userId,
      problemTitle: new RegExp(`^${escapeRegex(data.problemTitle)}$`, 'i'),
      platform: new RegExp(`^${escapeRegex(data.platform)}$`, 'i'),
    })
    if (duplicate) {
      return response.status(409).json({
        message: 'This problem is already in your progress list.',
      })
    }

    const entry = await DsaProgress.create({ ...data, user: request.userId })
    return response.status(201).json({
      message: 'DSA progress added successfully.',
      entry: publicDsaProgress(entry),
    })
  } catch (error) {
    logDsaError('Create DSA progress', error)
    return response.status(500).json({ message: 'Unable to add DSA progress right now.' })
  }
})

router.get('/stats', async (request, response) => {
  try {
    const entries = await DsaProgress.find({ user: request.userId })
      .select('solved status difficulty')
      .lean()
    const statusCounts = { 'To Do': 0, Attempted: 0, Solved: 0 }
    const difficultyProgress = {
      Easy: { total: 0, solved: 0 },
      Medium: { total: 0, solved: 0 },
      Hard: { total: 0, solved: 0 },
    }

    for (const entry of entries) {
      const status = STATUSES.has(entry.status)
        ? entry.status
        : entry.solved ? 'Solved' : 'To Do'
      statusCounts[status] += 1
      if (difficultyProgress[entry.difficulty]) {
        difficultyProgress[entry.difficulty].total += 1
        if (status === 'Solved') {
          difficultyProgress[entry.difficulty].solved += 1
        }
      }
    }
    const solvedCount = statusCounts.Solved
    const difficultySolvedCounts = Object.fromEntries(
      Object.entries(difficultyProgress).map(([difficulty, progress]) => [difficulty, progress.solved]),
    )

    return response.status(200).json({
      stats: {
        totalProblems: entries.length,
        solvedCount,
        remainingCount: entries.length - solvedCount,
        statusCounts,
        difficultyProgress,
        difficultySolvedCounts,
      },
    })
  } catch (error) {
    logDsaError('Get DSA statistics', error)
    return response.status(500).json({ message: 'Unable to load DSA statistics right now.' })
  }
})

router.get('/', async (request, response) => {
  try {
    const entries = await DsaProgress.find({ user: request.userId })
    return response.status(200).json({ entries: entries.map(publicDsaProgress) })
  } catch (error) {
    logDsaError('List DSA progress', error)
    return response.status(500).json({ message: 'Unable to load DSA progress right now.' })
  }
})

router.put('/:id', validDsaId, async (request, response) => {
  const { data, errors } = validateDsaInput(request.body, { partial: true })
  if (sendValidationErrors(response, errors)) {
    return
  }

  try {
    if (Object.hasOwn(data, 'status') && data.status !== 'Solved' && !Object.hasOwn(data, 'dateSolved')) {
      data.dateSolved = null
    }
    if (Object.hasOwn(data, 'solved') && data.solved === false && !Object.hasOwn(data, 'dateSolved')) {
      data.dateSolved = null
    }

    const title = data.problemTitle
    const platform = data.platform
    if (title || platform) {
      const current = await DsaProgress.findOne({
        _id: request.params.id,
        user: request.userId,
      }).select('problemTitle platform')
      if (!current) {
        return response.status(404).json({ message: 'DSA progress entry was not found.' })
      }
      const nextTitle = title || current.problemTitle
      const nextPlatform = platform || current.platform
      const duplicate = await DsaProgress.findOne({
        _id: { $ne: request.params.id },
        user: request.userId,
        problemTitle: new RegExp(`^${escapeRegex(nextTitle)}$`, 'i'),
        platform: new RegExp(`^${escapeRegex(nextPlatform)}$`, 'i'),
      })
      if (duplicate) {
        return response.status(409).json({
          message: 'This problem is already in your progress list.',
        })
      }
    }

    const entry = await DsaProgress.findOneAndUpdate(
      { _id: request.params.id, user: request.userId },
      { $set: data },
      { new: true, runValidators: true },
    )
    if (!entry) {
      return response.status(404).json({ message: 'DSA progress entry was not found.' })
    }
    return response.status(200).json({
      message: 'DSA progress updated successfully.',
      entry: publicDsaProgress(entry),
    })
  } catch (error) {
    logDsaError('Update DSA progress', error)
    return response.status(500).json({ message: 'Unable to update DSA progress right now.' })
  }
})

router.delete('/:id', validDsaId, async (request, response) => {
  try {
    const entry = await DsaProgress.findOneAndDelete({
      _id: request.params.id,
      user: request.userId,
    })
    if (!entry) {
      return response.status(404).json({ message: 'DSA progress entry was not found.' })
    }
    return response.status(200).json({
      message: 'DSA progress deleted successfully.',
      entry: publicDsaProgress(entry),
    })
  } catch (error) {
    logDsaError('Delete DSA progress', error)
    return response.status(500).json({ message: 'Unable to delete DSA progress right now.' })
  }
})

module.exports = router

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
