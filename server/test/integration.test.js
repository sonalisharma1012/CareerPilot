const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const express = require('express')
const DsaProgress = require('../models/DsaProgress')
const Job = require('../models/Job')
const Resume = require('../models/Resume')
const User = require('../models/User')
const authRoutes = require('../routes/authRoutes')
const dsaRoutes = require('../routes/dsaRoutes')
const jobRoutes = require('../routes/jobRoutes')
const readinessRoutes = require('../routes/readinessRoutes')
const resumeRoutes = require('../routes/resumeRoutes')
const skillsRoutes = require('../routes/skillsRoutes')
const userRoutes = require('../routes/userRoutes')

const integrationSecret = 'careerpilot-integration-test-secret-not-used-by-server'
process.env.JWT_SECRET = integrationSecret
const users = new Map()
const jobs = new Map()
const dsaEntries = new Map()
const resumes = new Map()
let nextId = 1

function objectId() {
  return String(nextId++).padStart(24, '0')
}

function query(value) {
  return {
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject)
    },
    select() {
      return Promise.resolve(value)
    },
    lean() {
      return Promise.resolve(value)
    },
  }
}

function matchesDsa(entry, filter) {
  if (filter.user && entry.user !== filter.user) return false
  if (filter._id && filter._id.$ne && entry.id === filter._id.$ne) return false
  if (typeof filter.problemTitle === 'object' && !filter.problemTitle.test(entry.problemTitle)) return false
  if (typeof filter.platform === 'object' && !filter.platform.test(entry.platform)) return false
  if (filter._id && !filter._id.$ne && entry.id !== filter._id) return false
  return true
}

function installStoreStubs() {
  const original = new Map()
  const stubs = [
    [User, {
      findOne: (filter) => query([...users.values()].find((user) => user.email === filter.email) || null),
      findById: (id) => query(users.get(String(id)) || null),
      create: async (data) => {
        const user = {
          ...data,
          id: objectId(),
          skills: [],
          skillDetails: [],
          careerInterests: [],
          save: async function save() { users.set(this.id, this) },
        }
        users.set(user.id, user)
        return user
      },
    }],
    [Job, {
      create: async (data) => {
        const job = { ...data, id: objectId(), createdAt: new Date(), updatedAt: new Date() }
        jobs.set(job.id, job)
        return job
      },
      find: async (filter) => [...jobs.values()].filter((job) => job.user === filter.user),
      findOne: async (filter) => {
        const job = jobs.get(String(filter._id))
        return job?.user === filter.user ? job : null
      },
      findOneAndUpdate: async (filter, update) => {
        const job = jobs.get(String(filter._id))
        if (!job || job.user !== filter.user) return null
        Object.assign(job, update.$set, { updatedAt: new Date() })
        return job
      },
      findOneAndDelete: async (filter) => {
        const job = jobs.get(String(filter._id))
        if (!job || job.user !== filter.user) return null
        jobs.delete(job.id)
        return job
      },
    }],
    [DsaProgress, {
      findOne: (filter) => query([...dsaEntries.values()].find((entry) => matchesDsa(entry, filter)) || null),
      create: async (data) => {
        const entry = { ...data, id: objectId(), createdAt: new Date(), updatedAt: new Date() }
        dsaEntries.set(entry.id, entry)
        return entry
      },
      find: (filter) => {
        const found = [...dsaEntries.values()].filter((entry) => entry.user === filter.user)
        return {
          select: () => ({ lean: async () => found }),
          then: (resolve, reject) => Promise.resolve(found).then(resolve, reject),
        }
      },
      findOneAndUpdate: async (filter, update) => {
        const entry = dsaEntries.get(String(filter._id))
        if (!entry || entry.user !== filter.user) return null
        Object.assign(entry, update.$set, { updatedAt: new Date() })
        return entry
      },
      findOneAndDelete: async (filter) => {
        const entry = dsaEntries.get(String(filter._id))
        if (!entry || entry.user !== filter.user) return null
        dsaEntries.delete(entry.id)
        return entry
      },
    }],
    [Resume, {
      findOne: (filter) => query(resumes.get(String(filter.user)) || null),
      findOneAndUpdate: (filter, update) => {
        const existing = resumes.get(String(filter.user))
        const resume = {
          ...existing,
          ...update.$set,
          id: existing?.id || objectId(),
          user: String(filter.user),
        }
        resumes.set(String(filter.user), resume)
        return query(resume)
      },
    }],
  ]

  for (const [model, methods] of stubs) {
    original.set(model, Object.fromEntries(Object.keys(methods).map((key) => [key, model[key]])))
    Object.assign(model, methods)
  }
  return () => {
    for (const [model, methods] of original) Object.assign(model, methods)
    users.clear()
    jobs.clear()
    dsaEntries.clear()
    resumes.clear()
  }
}

const app = express()
app.use(express.json({ limit: '100kb' }))
app.use('/api/auth', authRoutes)
app.use('/api/jobs', jobRoutes)
app.use('/api/dsa', dsaRoutes)
app.use('/api/users', userRoutes)
app.use('/api/skills', skillsRoutes)
app.use('/api/readiness', readinessRoutes)
app.use('/api/resume', resumeRoutes)

let server
let baseUrl
let restoreModels

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.authorization = `Bearer ${token}`
  if (body !== undefined) headers['content-type'] = 'application/json'
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function json(response) {
  return { status: response.status, ...(await response.json()) }
}

before(async () => {
  restoreModels = installStoreStubs()
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  restoreModels()
})

test('integration: signup, login, session verification, and isolated account lifecycle', async () => {
  const signup = await json(await request('/api/auth/signup', {
    method: 'POST',
    body: { name: 'Integration Student', email: `integration-${Date.now()}@example.com`, password: 'secure-password-123' },
  }))
  assert.equal(signup.status, 201)
  assert.equal(typeof signup.token, 'string')
  const signedUpId = signup.user.id

  const login = await json(await request('/api/auth/login', {
    method: 'POST',
    body: { email: signup.user.email, password: 'secure-password-123' },
  }))
  assert.equal(login.status, 200)
  assert.equal(login.user.id, signedUpId)
  const session = await json(await request('/api/auth/me', { token: login.token }))
  assert.equal(session.status, 200)
  assert.equal(session.user.id, signedUpId)

  const secondSignup = await json(await request('/api/auth/signup', {
    method: 'POST',
    body: { name: 'Other Student', email: `other-${Date.now()}@example.com`, password: 'secure-password-456' },
  }))
  assert.equal(secondSignup.status, 201)

  const application = await json(await request('/api/jobs', {
    method: 'POST',
    token: login.token,
    body: { companyName: 'Example Co', jobRole: 'Engineer', status: 'Applied', appliedDate: '2026-10-25' },
  }))
  assert.equal(application.status, 201)
  const jobId = application.job.id
  const updateJob = await json(await request(`/api/jobs/${jobId}`, {
    method: 'PUT', token: login.token, body: { status: 'Interview', notes: 'Technical round' },
  }))
  assert.equal(updateJob.status, 200)
  assert.equal(updateJob.job.status, 'Interview')
  assert.equal((await json(await request('/api/jobs', { token: secondSignup.token }))).jobs.length, 0)
  assert.equal((await json(await request(`/api/jobs/${jobId}`, { token: secondSignup.token }))).status, 404)
  assert.equal((await json(await request(`/api/jobs/${jobId}`, { method: 'DELETE', token: secondSignup.token }))).status, 404)
  assert.equal((await json(await request(`/api/jobs/${jobId}`, { token: login.token }))).job.companyName, 'Example Co')
  assert.equal((await json(await request(`/api/jobs/${jobId}`, { method: 'DELETE', token: login.token }))).status, 200)
  assert.equal((await json(await request('/api/jobs', { token: login.token }))).jobs.length, 0)

  const unauthorized = await json(await request('/api/auth/me'))
  assert.equal(unauthorized.status, 401)
})

test('integration: DSA, profile, skills, readiness, and resume persist across subsequent requests', async () => {
  const signup = await json(await request('/api/auth/signup', {
    method: 'POST',
    body: { name: 'Progress Student', email: `progress-${Date.now()}@example.com`, password: 'secure-password-789' },
  }))
  const token = signup.token
  const initialReadiness = await json(await request('/api/readiness', { token }))
  assert.equal(initialReadiness.status, 200)
  const initialScore = initialReadiness.readiness.score

  const dsa = await json(await request('/api/dsa', {
    method: 'POST',
    token,
    body: { problemTitle: 'Two Sum', platform: 'LeetCode', topic: 'Arrays', difficulty: 'Easy', status: 'Attempted' },
  }))
  assert.equal(dsa.status, 201)
  const dsaId = dsa.entry.id
  assert.equal((await json(await request('/api/dsa', { token }))).entries.length, 1)
  const updatedDsa = await json(await request(`/api/dsa/${dsaId}`, {
    method: 'PUT', token, body: { status: 'Solved', dateSolved: '2026-10-25' },
  }))
  assert.equal(updatedDsa.status, 200)
  const stats = (await json(await request('/api/dsa/stats', { token }))).stats
  assert.equal(stats.totalProblems, 1)
  assert.equal(stats.solvedCount, 1)
  assert.equal(stats.difficultyProgress.Easy.solved, 1)
  const afterDsaReadiness = await json(await request('/api/readiness', { token }))
  assert.equal(afterDsaReadiness.readiness.score, initialScore + 3)

  const profileUpdate = await json(await request('/api/users/me', {
    method: 'PUT',
    token,
    body: {
      name: 'Progress Student',
      university: 'Test University',
      degree: 'BSc',
      graduationYear: 2027,
      targetRole: 'Software Engineer',
      preferredLocation: 'Remote',
    },
  }))
  assert.equal(profileUpdate.status, 200)
  const skillsUpdate = await json(await request('/api/skills', {
    method: 'PUT',
    token,
    body: { skills: [{ name: 'JavaScript', category: 'Technical', proficiency: 'Intermediate' }] },
  }))
  assert.equal(skillsUpdate.status, 200)
  const profileReload = await json(await request('/api/users/me', { token }))
  const skillsReload = await json(await request('/api/skills', { token }))
  assert.equal(profileReload.user.university, 'Test University')
  assert.equal(skillsReload.skills[0].name, 'JavaScript')
  assert.equal((await json(await request('/api/readiness', { token }))).readiness.score, 49)

  const resumeBody = {
    contact: { name: 'Progress Student', email: 'student@example.com' },
    education: [{ school: 'Test University', degree: 'BSc' }],
    skills: ['JavaScript'],
    projects: [{ name: 'Portfolio app', description: 'Built a web application.' }],
    experience: [],
    certifications: [],
  }
  const saveResume = await json(await request('/api/resume', { method: 'PUT', token, body: resumeBody }))
  assert.equal(saveResume.status, 200)
  const reloadResume = await json(await request('/api/resume', { token }))
  assert.equal(reloadResume.resume.projects[0].name, 'Portfolio app')
  const otherAccount = await json(await request('/api/auth/signup', {
    method: 'POST',
    body: { name: 'Different Student', email: `different-${Date.now()}@example.com`, password: 'secure-password-012' },
  }))
  assert.equal((await json(await request('/api/resume', { token: otherAccount.token }))).resume.contact.name || '', '')
  assert.equal(reloadResume.resume.contact.name, 'Progress Student')

  assert.equal((await json(await request(`/api/dsa/${dsaId}`, {
    method: 'DELETE', token, body: {},
  }))).status, 200)
  assert.equal((await json(await request('/api/dsa/stats', { token }))).stats.totalProblems, 0)
})

test('integration: invalid input and service failures return useful errors without false success', async () => {
  const signup = await json(await request('/api/auth/signup', {
    method: 'POST',
    body: { name: 'Error Student', email: `errors-${Date.now()}@example.com`, password: 'secure-password-000' },
  }))
  const invalid = await json(await request('/api/jobs', {
    method: 'POST',
    token: signup.token,
    body: { companyName: '', jobRole: 'Engineer' },
  }))
  assert.equal(invalid.status, 400)
  assert.match(invalid.message, /check the submitted details/i)

  const original = User.findById
  User.findById = () => { throw new Error('isolated service failure') }
  try {
    const failure = await json(await request('/api/users/me', { token: signup.token }))
    assert.equal(failure.status, 500)
    assert.match(failure.message, /unable to load your profile/i)
  } finally {
    User.findById = original
  }

  const unavailable = await fetch('http://127.0.0.1:1/api/health').catch((error) => error)
  assert.ok(unavailable instanceof Error)
})
