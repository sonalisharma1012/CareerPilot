const express = require('express')
const requireAuth = require('../middleware/requireAuth')
const User = require('../models/User')

const router = express.Router()
const PROFICIENCIES = new Set(['Not specified', 'Beginner', 'Intermediate', 'Advanced'])
const CATEGORIES = new Set(['Technical', 'Data', 'Soft skills', 'Tools', 'Other'])

function validateSkills(body) {
  const errors = []
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { skills: [], errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] }
  }

  const fields = Object.keys(body)
  if (fields.some((field) => field !== 'skills')) {
    errors.push({ field: 'body', message: 'Only the skills field is allowed.' })
  }

  if (!Object.hasOwn(body, 'skills') || !Array.isArray(body.skills) || body.skills.length > 50) {
    errors.push({ field: 'skills', message: 'skills must be an array of at most 50 skill entries.' })
    return { skills: [], errors }
  }

  const skills = []
  for (const [index, value] of body.skills.entries()) {
    const item = typeof value === 'string' ? { name: value } : value
    if (
      !item || typeof item !== 'object' || Array.isArray(item)
      || typeof item.name !== 'string' || !item.name.trim() || item.name.trim().length > 100
    ) {
      errors.push({
        field: `skills[${index}]`,
        message: 'Each skill needs a non-empty name of at most 100 characters.',
      })
      continue
    }
    if (Object.keys(item).some((field) => !['name', 'category', 'proficiency'].includes(field))) {
      errors.push({ field: `skills[${index}]`, message: 'Skill entries may only include name, category, and proficiency.' })
      continue
    }

    const category = item.category === undefined ? 'Other' : item.category
    const proficiency = item.proficiency === undefined ? 'Not specified' : item.proficiency
    if (typeof category !== 'string' || !CATEGORIES.has(category)) {
      errors.push({ field: `skills[${index}].category`, message: 'Choose a supported skill category.' })
    }
    if (typeof proficiency !== 'string' || !PROFICIENCIES.has(proficiency)) {
      errors.push({ field: `skills[${index}].proficiency`, message: 'Choose a supported proficiency level.' })
    }
    skills.push({
      name: item.name.trim(),
      category: CATEGORIES.has(category) ? category : 'Other',
      proficiency: PROFICIENCIES.has(proficiency) ? proficiency : 'Not specified',
    })
  }

  const seen = new Set()
  return {
    skills: skills.filter((skill) => {
      const key = skill.name.toLowerCase()
      if (seen.has(key)) {
        return false
      }
      seen.add(key)
      return true
    }),
    errors,
  }
}

function normalizeSkills(user) {
  if (Array.isArray(user.skillDetails) && user.skillDetails.length) {
    return user.skillDetails.map(({ name, category, proficiency }) => ({
      name,
      category: category || 'Other',
      proficiency: PROFICIENCIES.has(proficiency) ? proficiency : 'Not specified',
    }))
  }
  return (user.skills || []).map((name) => ({
    name,
    category: 'Other',
    proficiency: 'Not specified',
  }))
}

function logSkillsError(action, error) {
  console.error(`${action} request failed.`, {
    name: error instanceof Error ? error.name : 'UnknownError',
    code: error && typeof error === 'object' ? error.code : undefined,
  })
}

router.use(requireAuth)

router.get('/', async (request, response) => {
  try {
    const user = await User.findById(request.userId).select('skills skillDetails')
    if (!user) {
      return response.status(404).json({ message: 'User account was not found.' })
    }
    return response.status(200).json({ skills: normalizeSkills(user) })
  } catch (error) {
    logSkillsError('Get skills', error)
    return response.status(500).json({ message: 'Unable to load your skills right now.' })
  }
})

router.put('/', async (request, response) => {
  const { skills, errors } = validateSkills(request.body)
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
    user.skillDetails = skills
    user.skills = skills.map((skill) => skill.name)
    await user.save()
    return response.status(200).json({
      message: 'Skills updated successfully.',
      skills: normalizeSkills(user),
    })
  } catch (error) {
    logSkillsError('Update skills', error)
    return response.status(500).json({ message: 'Unable to update your skills right now.' })
  }
})

module.exports = router
