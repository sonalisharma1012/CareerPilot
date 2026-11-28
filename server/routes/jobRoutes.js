const express = require('express')
const mongoose = require('mongoose')
const requireAuth = require('../middleware/requireAuth')
const Job = require('../models/Job')

const router = express.Router()
const JOB_FIELDS = new Set([
  'companyName',
  'jobRole',
  'status',
  'appliedDate',
  'jobLink',
  'location',
  'notes',
])
const JOB_STATUSES = new Set([
  'Saved',
  'Applied',
  'Assessment',
  'Interview',
  'Offer',
  'Rejected',
  'Withdrawn',
])
const STRING_LIMITS = {
  companyName: 150,
  jobRole: 150,
  jobLink: 2048,
  location: 150,
  notes: 5000,
}

function validateJobInput(body, { partial = false } = {}) {
  const errors = []
  const data = {}

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { data, errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] }
  }

  for (const field of Object.keys(body)) {
    if (!JOB_FIELDS.has(field)) {
      errors.push({ field, message: 'This field is not allowed.' })
    }
  }

  for (const field of ['companyName', 'jobRole']) {
    if (!partial || Object.hasOwn(body, field)) {
      if (typeof body[field] !== 'string' || !body[field].trim()) {
        errors.push({ field, message: `${field} is required and must be text.` })
      } else if (body[field].trim().length > STRING_LIMITS[field]) {
        errors.push({ field, message: `${field} must be ${STRING_LIMITS[field]} characters or fewer.` })
      } else {
        data[field] = body[field].trim()
      }
    }
  }

  for (const field of ['jobLink', 'location', 'notes']) {
    if (Object.hasOwn(body, field)) {
      if (typeof body[field] !== 'string') {
        errors.push({ field, message: `${field} must be text.` })
        continue
      }

      const value = body[field].trim()
      if (value.length > STRING_LIMITS[field]) {
        errors.push({ field, message: `${field} must be ${STRING_LIMITS[field]} characters or fewer.` })
      } else if (field === 'jobLink' && value) {
        try {
          const url = new URL(value)
          if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            throw new Error('Unsupported URL protocol.')
          }
          data[field] = value
        } catch {
          errors.push({ field, message: 'jobLink must be a valid HTTP or HTTPS URL.' })
        }
      } else {
        data[field] = value
      }
    }
  }

  if (Object.hasOwn(body, 'status')) {
    if (typeof body.status !== 'string' || !JOB_STATUSES.has(body.status)) {
      errors.push({ field: 'status', message: 'status must be one of the supported application statuses.' })
    } else {
      data.status = body.status
    }
  }

  if (Object.hasOwn(body, 'appliedDate')) {
    if (typeof body.appliedDate !== 'string' || !body.appliedDate.trim()) {
      errors.push({ field: 'appliedDate', message: 'appliedDate must be a valid date string.' })
    } else {
      const dateValue = body.appliedDate.trim()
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
        errors.push({ field: 'appliedDate', message: 'appliedDate must be a valid date string.' })
      } else {
        data.appliedDate = date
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

function validJobId(request, response, next) {
  if (!mongoose.isObjectIdOrHexString(request.params.id)) {
    response.status(400).json({ message: 'A valid job ID is required.' })
    return
  }
  return next()
}

function publicJob(job) {
  return {
    id: job.id,
    companyName: job.companyName,
    jobRole: job.jobRole,
    status: job.status,
    appliedDate: job.appliedDate,
    jobLink: job.jobLink,
    location: job.location,
    notes: job.notes,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  }
}

function logJobError(action, error) {
  console.error(`${action} request failed.`, {
    name: error instanceof Error ? error.name : 'UnknownError',
    code: error && typeof error === 'object' ? error.code : undefined,
  })
}

router.use(requireAuth)

router.post('/', async (request, response) => {
  const { data, errors } = validateJobInput(request.body)
  if (sendValidationErrors(response, errors)) {
    return
  }

  try {
    const job = await Job.create({ ...data, user: request.userId })
    return response.status(201).json({
      message: 'Job application created successfully.',
      job: publicJob(job),
    })
  } catch (error) {
    logJobError('Create job application', error)
    return response.status(500).json({ message: 'Unable to create the job application right now.' })
  }
})

router.get('/', async (request, response) => {
  try {
    const jobs = await Job.find({ user: request.userId })
    return response.status(200).json({ jobs: jobs.map(publicJob) })
  } catch (error) {
    logJobError('List job applications', error)
    return response.status(500).json({ message: 'Unable to load job applications right now.' })
  }
})

router.get('/:id', validJobId, async (request, response) => {
  try {
    const job = await Job.findOne({ _id: request.params.id, user: request.userId })
    if (!job) {
      return response.status(404).json({ message: 'Job application was not found.' })
    }
    return response.status(200).json({ job: publicJob(job) })
  } catch (error) {
    logJobError('Get job application', error)
    return response.status(500).json({ message: 'Unable to load the job application right now.' })
  }
})

router.put('/:id', validJobId, async (request, response) => {
  const { data, errors } = validateJobInput(request.body, { partial: true })
  if (sendValidationErrors(response, errors)) {
    return
  }

  try {
    const job = await Job.findOneAndUpdate(
      { _id: request.params.id, user: request.userId },
      { $set: data },
      { new: true, runValidators: true },
    )
    if (!job) {
      return response.status(404).json({ message: 'Job application was not found.' })
    }
    return response.status(200).json({
      message: 'Job application updated successfully.',
      job: publicJob(job),
    })
  } catch (error) {
    logJobError('Update job application', error)
    return response.status(500).json({ message: 'Unable to update the job application right now.' })
  }
})

router.delete('/:id', validJobId, async (request, response) => {
  try {
    const job = await Job.findOneAndDelete({ _id: request.params.id, user: request.userId })
    if (!job) {
      return response.status(404).json({ message: 'Job application was not found.' })
    }
    return response.status(200).json({
      message: 'Job application deleted successfully.',
      job: publicJob(job),
    })
  } catch (error) {
    logJobError('Delete job application', error)
    return response.status(500).json({ message: 'Unable to delete the job application right now.' })
  }
})

module.exports = router
