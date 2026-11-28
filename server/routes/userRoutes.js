const express = require('express')
const requireAuth = require('../middleware/requireAuth')
const User = require('../models/User')

const router = express.Router()
const PROFILE_FIELDS = new Set([
  'name',
  'skills',
  'targetRole',
  'preferredLocation',
  'careerInterests',
  'university',
  'degree',
  'graduationYear',
  'portfolioUrl',
])
const STRING_LIMITS = {
  name: 100,
  targetRole: 150,
  preferredLocation: 150,
  university: 150,
  degree: 150,
}

function validateProfileInput(body) {
  const errors = []
  const data = {}

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { data, errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] }
  }

  for (const field of Object.keys(body)) {
    if (!PROFILE_FIELDS.has(field)) {
      errors.push({ field, message: 'This field is not allowed.' })
    }
  }

  if (Object.keys(body).length === 0) {
    errors.push({ field: 'body', message: 'Provide at least one profile field to update.' })
  }

  for (const field of ['name', 'targetRole', 'preferredLocation', 'university', 'degree']) {
    if (Object.hasOwn(body, field)) {
      if (typeof body[field] !== 'string' || (field === 'name' && !body[field].trim())) {
        errors.push({ field, message: `${field} must be text${field === 'name' ? ' and cannot be empty' : ''}.` })
      } else if (body[field].trim().length > STRING_LIMITS[field]) {
        errors.push({ field, message: `${field} must be ${STRING_LIMITS[field]} characters or fewer.` })
      } else {
        data[field] = body[field].trim()
      }
    }
  }

  if (Object.hasOwn(body, 'graduationYear')) {
    const year = body.graduationYear
    if (year === null || year === '') {
      data.graduationYear = null
    } else if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      errors.push({ field: 'graduationYear', message: 'graduationYear must be a year between 2000 and 2100.' })
    } else {
      data.graduationYear = year
    }
  }

  if (Object.hasOwn(body, 'portfolioUrl')) {
    const value = body.portfolioUrl
    if (typeof value !== 'string' || value.length > 2048) {
      errors.push({ field: 'portfolioUrl', message: 'portfolioUrl must be a URL of at most 2048 characters.' })
    } else if (value.trim()) {
      try {
        const url = new URL(value.trim())
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol')
        data.portfolioUrl = url.toString()
      } catch {
        errors.push({ field: 'portfolioUrl', message: 'portfolioUrl must be a valid HTTP or HTTPS URL.' })
      }
    } else {
      data.portfolioUrl = ''
    }
  }

  for (const field of ['skills', 'careerInterests']) {
    if (Object.hasOwn(body, field)) {
      if (!Array.isArray(body[field]) || body[field].length > 50) {
        errors.push({ field, message: `${field} must be an array of at most 50 text values.` })
        continue
      }

      const values = []
      let valid = true
      for (const [index, value] of body[field].entries()) {
        if (typeof value !== 'string' || !value.trim() || value.trim().length > 100) {
          errors.push({
            field: `${field}[${index}]`,
            message: 'Each value must be non-empty text of at most 100 characters.',
          })
          valid = false
        } else {
          values.push(value.trim())
        }
      }

      if (valid) {
        const seen = new Set()
        data[field] = values.filter((value) => {
          const key = value.toLowerCase()
          if (seen.has(key)) {
            return false
          }
          seen.add(key)
          return true
        })
      }
    }
  }

  return { data, errors }
}

function publicProfile(user) {
  const skills = (user.skills || []).map((skill) => (
    typeof skill === 'string' ? skill : skill.name
  ))
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    skills,
    university: user.university || '',
    degree: user.degree || '',
    graduationYear: user.graduationYear || '',
    portfolioUrl: user.portfolioUrl || '',
    targetRole: user.targetRole || '',
    preferredLocation: user.preferredLocation || '',
    careerInterests: user.careerInterests || [],
  }
}

function logUserError(action, error) {
  console.error(`${action} request failed.`, {
    name: error instanceof Error ? error.name : 'UnknownError',
    code: error && typeof error === 'object' ? error.code : undefined,
  })
}

router.use(requireAuth)

router.get('/me', async (request, response) => {
  try {
    const user = await User.findById(request.userId)
    if (!user) {
      return response.status(404).json({ message: 'User account was not found.' })
    }
    return response.status(200).json({ user: publicProfile(user) })
  } catch (error) {
    logUserError('Get user profile', error)
    return response.status(500).json({ message: 'Unable to load your profile right now.' })
  }
})

router.put('/me', async (request, response) => {
  const { data, errors } = validateProfileInput(request.body)
  if (errors.length) {
    return response.status(400).json({
      message: 'Please check the submitted details.',
      errors,
    })
  }

  try {
    const user = await User.findById(request.userId)
    if (!user) {
      return response.status(404).json({ message: 'User account was not found.' })
    }

    const { skills, ...profileData } = data
    Object.assign(user, profileData)
    if (skills) {
      const existingDetails = new Map(
        (user.skillDetails || []).map((skill) => [skill.name.toLowerCase(), skill]),
      )
      user.skills = skills
      user.skillDetails = skills.map((name) => {
        const existing = existingDetails.get(name.toLowerCase())
        return existing || { name, category: 'Other', proficiency: 'Not specified' }
      })
    }
    await user.save()
    return response.status(200).json({
      message: 'Profile updated successfully.',
      user: publicProfile(user),
    })
  } catch (error) {
    logUserError('Update user profile', error)
    return response.status(500).json({ message: 'Unable to update your profile right now.' })
  }
})

module.exports = router
