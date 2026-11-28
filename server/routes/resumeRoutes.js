const express = require('express')
const requireAuth = require('../middleware/requireAuth')
const Resume = require('../models/Resume')

const router = express.Router()
const MAX_TEXT_LENGTH = 30000
const SECTIONS = {
  education: { fields: ['school', 'degree', 'location', 'startDate', 'endDate', 'details'], limit: 10 },
  projects: { fields: ['name', 'description', 'technologies', 'link'], limit: 20 },
  experience: { fields: ['organization', 'role', 'location', 'startDate', 'endDate', 'description'], limit: 20 },
  certifications: { fields: ['name', 'issuer', 'date', 'credentialUrl'], limit: 30 },
}
const CONTACT_FIELDS = ['name', 'email', 'phone', 'location', 'linkedin', 'portfolio']
const FIELD_LIMITS = {
  school: 150, degree: 150, location: 150, startDate: 40, endDate: 40, details: 2000,
  name: 150, description: 3000, technologies: 300, link: 2048,
  organization: 150, role: 150, issuer: 150, date: 40, credentialUrl: 2048,
}
const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'also', 'among', 'and', 'are', 'because',
  'been', 'before', 'being', 'between', 'both', 'but', 'can', 'could', 'from', 'have',
  'into', 'its', 'more', 'most', 'other', 'our', 'over', 'such', 'than', 'that', 'their',
  'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'under', 'upon',
  'using', 'very', 'was', 'were', 'what', 'when', 'where', 'which', 'while', 'with',
  'will', 'would', 'your', 'you', 'the', 'for', 'are', 'not', 'all', 'any', 'per', 'job',
  'role', 'work', 'team', 'candidate', 'ability', 'years', 'year', 'must', 'able', 'looking',
])

function validateResume(body) {
  const errors = []
  const data = {}
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { data, errors: [{ field: 'body', message: 'Request body must be a JSON object.' }] }
  }
  const allowed = new Set(['contact', 'education', 'skills', 'projects', 'experience', 'certifications'])
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) errors.push({ field: key, message: 'This resume field is not allowed.' })
  }

  if (!body.contact || typeof body.contact !== 'object' || Array.isArray(body.contact)) {
    errors.push({ field: 'contact', message: 'contact must be an object.' })
  } else {
    for (const key of Object.keys(body.contact)) {
      if (!CONTACT_FIELDS.includes(key)) errors.push({ field: `contact.${key}`, message: 'This contact field is not allowed.' })
    }
    data.contact = {}
    for (const field of CONTACT_FIELDS) {
      const value = body.contact[field] === undefined ? '' : body.contact[field]
      if (typeof value !== 'string' || value.length > (field === 'name' ? 100 : field === 'email' ? 254 : field === 'phone' ? 40 : 2048)) {
        errors.push({ field: `contact.${field}`, message: 'Contact details must be text within the supported length.' })
      } else {
        data.contact[field] = value.trim()
      }
    }
    if (data.contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contact.email)) {
      errors.push({ field: 'contact.email', message: 'Enter a valid contact email.' })
    }
    for (const field of ['linkedin', 'portfolio']) {
      if (data.contact[field] && !isHttpUrl(data.contact[field])) {
        errors.push({ field: `contact.${field}`, message: 'Links must be valid HTTP or HTTPS URLs.' })
      }
    }
  }

  for (const [section, { fields, limit }] of Object.entries(SECTIONS)) {
    if (!Array.isArray(body[section]) || body[section].length > limit) {
      errors.push({ field: section, message: `${section} must be an array with at most ${limit} entries.` })
      continue
    }
    data[section] = body[section].map((entry, index) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        errors.push({ field: `${section}[${index}]`, message: 'Each entry must be an object.' })
        return {}
      }
      for (const key of Object.keys(entry)) {
        if (!fields.includes(key)) errors.push({ field: `${section}[${index}].${key}`, message: 'This entry field is not allowed.' })
      }
      const clean = {}
      for (const field of fields) {
        const value = entry[field] === undefined ? '' : entry[field]
        if (typeof value !== 'string' || value.length > FIELD_LIMITS[field]) {
          errors.push({ field: `${section}[${index}].${field}`, message: 'Entry fields must be text within the supported length.' })
        } else {
          clean[field] = value.trim()
        }
      }
      for (const field of ['link', 'credentialUrl']) {
        if (clean[field] && !isHttpUrl(clean[field])) {
          errors.push({ field: `${section}[${index}].${field}`, message: 'Links must be valid HTTP or HTTPS URLs.' })
        }
      }
      return clean
    })
  }

  if (!Array.isArray(body.skills) || body.skills.length > 100) {
    errors.push({ field: 'skills', message: 'skills must be an array of at most 100 text values.' })
  } else {
    data.skills = []
    body.skills.forEach((skill, index) => {
      if (typeof skill !== 'string' || !skill.trim() || skill.trim().length > 100) {
        errors.push({ field: `skills[${index}]`, message: 'Each skill must be non-empty text of at most 100 characters.' })
      } else if (!data.skills.some((saved) => saved.toLowerCase() === skill.trim().toLowerCase())) {
        data.skills.push(skill.trim())
      }
    })
  }
  return { data, errors }
}

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

function publicResume(resume, userId) {
  return {
    id: resume?._id?.toString() || resume?.id || null,
    user: userId,
    contact: resume?.contact || {},
    education: resume?.education || [],
    skills: resume?.skills || [],
    projects: resume?.projects || [],
    experience: resume?.experience || [],
    certifications: resume?.certifications || [],
  }
}

function logResumeError(action, error) {
  console.error(`${action} request failed.`, {
    name: error instanceof Error ? error.name : 'UnknownError',
    code: error && typeof error === 'object' ? error.code : undefined,
  })
}

function tokenize(text) {
  return new Set(
    (text.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) || [])
      .map((word) => word.replace(/^[.-]+|[.-]+$/g, ''))
      .filter((word) => word.length >= 3 && !STOP_WORDS.has(word)),
  )
}

function analyzeResume(resumeText, jobDescription) {
  const jobTerms = tokenize(jobDescription)
  const resumeTerms = tokenize(resumeText)
  const matchedKeywords = [...jobTerms].filter((term) => resumeTerms.has(term)).sort()
  const missingKeywords = [...jobTerms].filter((term) => !resumeTerms.has(term)).sort()
  const hasContact = /email|phone|linkedin|contact/i.test(resumeText)
    || /[^\s@]+@[^\s@]+\.[^\s@]+/.test(resumeText)
  const hasExperience = /experience|employment|internship/i.test(resumeText)
  const hasProjects = /projects?/i.test(resumeText)
  const hasEducation = /education|university|degree|college/i.test(resumeText)
  const suggestions = []

  if (missingKeywords.length) {
    suggestions.push({
      type: 'keyword-alignment',
      text: `Review the job description terms missing from your text and add only those that accurately describe your experience: ${missingKeywords.slice(0, 12).join(', ')}${missingKeywords.length > 12 ? ', …' : ''}.`,
    })
  }
  if (hasProjects) {
    suggestions.push({
      type: 'project-description',
      text: 'For each project, state your own contribution, relevant tools, and outcome where you can support the facts.',
    })
  }
  if (!hasContact) suggestions.push({ type: 'section-coverage', text: 'Include a clearly labeled contact section if you want employers to contact you.' })
  if (!hasEducation) suggestions.push({ type: 'section-coverage', text: 'Consider adding a clearly labeled education section if it is relevant to this application.' })
  if (!hasProjects) suggestions.push({ type: 'section-coverage', text: 'Consider including relevant projects and describing your contribution.' })
  if (!hasExperience) suggestions.push({ type: 'section-coverage', text: 'Add relevant experience if you have it; do not add experience you have not had.' })
  const sentences = resumeText.split(/[.!?]\s+/).filter(Boolean)
  if (sentences.some((sentence) => sentence.trim().split(/\s+/).length > 35)) {
    suggestions.push({ type: 'clarity', text: 'Review long sentences and split them into concise, specific statements.' })
  }
  const bulletLines = resumeText.split(/\r?\n/).filter((line) => /^\s*[-*•]/.test(line))
  if (bulletLines.length && bulletLines.some((line) => !/\d/.test(line))) {
    suggestions.push({ type: 'project-description', text: 'Where truthful, make project or experience bullets more specific by naming scope, tools, or measurable outcomes. Do not invent metrics.' })
  }

  return {
    method: 'Deterministic text checks; no AI model was used.',
    disclaimer: 'This is not an ATS score, hiring decision, or guarantee of placement. Suggestions are checks, not claims about your qualifications.',
    keywordSummary: {
      jobDescriptionTerms: jobTerms.size,
      matchedCount: matchedKeywords.length,
      matchedKeywords,
      missingKeywords,
    },
    sectionChecks: [
      { section: 'Contact details', found: hasContact },
      { section: 'Education', found: hasEducation },
      { section: 'Projects', found: hasProjects },
      { section: 'Experience', found: hasExperience },
    ],
    suggestions,
  }
}

router.use(requireAuth)

router.get('/', async (request, response) => {
  try {
    const resume = await Resume.findOne({ user: request.userId }).lean()
    return response.status(200).json({ resume: publicResume(resume, request.userId) })
  } catch (error) {
    logResumeError('Get resume', error)
    return response.status(500).json({ message: 'Unable to load your resume right now.' })
  }
})

router.put('/', async (request, response) => {
  const { data, errors } = validateResume(request.body)
  if (errors.length) {
    return response.status(400).json({ message: 'Please check the submitted resume details.', errors })
  }
  try {
    const resume = await Resume.findOneAndUpdate(
      { user: request.userId },
      { $set: data, $setOnInsert: { user: request.userId } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean()
    return response.status(200).json({
      message: 'Resume saved successfully.',
      resume: publicResume(resume, request.userId),
    })
  } catch (error) {
    logResumeError('Save resume', error)
    return response.status(500).json({ message: 'Unable to save your resume right now.' })
  }
})

router.post('/analyze', (request, response) => {
  const body = request.body
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return response.status(400).json({ message: 'Request body must be a JSON object.' })
  }
  const allowed = new Set(['resumeText', 'jobDescription'])
  if (Object.keys(body).some((field) => !allowed.has(field))) {
    return response.status(400).json({ message: 'Only resumeText and jobDescription are accepted.' })
  }
  for (const field of ['resumeText', 'jobDescription']) {
    if (typeof body[field] !== 'string' || !body[field].trim() || body[field].length > MAX_TEXT_LENGTH) {
      return response.status(400).json({
        message: `${field} must be non-empty text of at most ${MAX_TEXT_LENGTH} characters.`,
        errors: [{ field, message: `${field} must be non-empty text of at most ${MAX_TEXT_LENGTH} characters.` }],
      })
    }
  }
  return response.status(200).json({ analysis: analyzeResume(body.resumeText, body.jobDescription) })
})

module.exports = router
