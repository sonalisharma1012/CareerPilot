const express = require('express')
const requireAuth = require('../middleware/requireAuth')
const DsaProgress = require('../models/DsaProgress')
const User = require('../models/User')

const router = express.Router()
const MAX_SCORED_SKILLS = 5
const MAX_SCORED_SOLVED_PROBLEMS = 10

function logReadinessError(error) {
  console.error('Get placement readiness request failed.', {
    name: error instanceof Error ? error.name : 'UnknownError',
    code: error && typeof error === 'object' ? error.code : undefined,
  })
}

function makeFactor({ key, label, earned, maximum, rule, recommendation, missingAreas = [] }) {
  return {
    key,
    label,
    earned,
    maximum,
    rule,
    met: earned === maximum,
    missingAreas,
    recommendation: earned === maximum ? '' : recommendation,
  }
}

router.get('/', requireAuth, async (request, response) => {
  try {
    const [user, dsaEntries] = await Promise.all([
      User.findById(request.userId),
      DsaProgress.find({ user: request.userId }).select('solved status').lean(),
    ])
    if (!user) {
      return response.status(404).json({ message: 'User account was not found.' })
    }

    const profileChecks = [
      { label: 'Name', met: Boolean(user.name && user.name.trim()) },
      {
        label: 'University and degree',
        met: Boolean(user.university && user.university.trim() && user.degree && user.degree.trim()),
      },
      { label: 'Graduation year', met: Number.isInteger(user.graduationYear) },
      { label: 'Target role', met: Boolean(user.targetRole && user.targetRole.trim()) },
      { label: 'Preferred location', met: Boolean(user.preferredLocation && user.preferredLocation.trim()) },
    ]
    const missingProfileAreas = profileChecks.filter((check) => !check.met).map((check) => check.label)
    const profilePoints = (profileChecks.length - missingProfileAreas.length) * 8
    const skills = Array.isArray(user.skillDetails) && user.skillDetails.length
      ? user.skillDetails
      : (user.skills || []).map((name) => ({ name }))
    const skillNames = skills
      .map((skill) => (typeof skill === 'string' ? skill : skill?.name))
      .filter((name) => typeof name === 'string' && name.trim())
    const uniqueSkillCount = new Set(
      skillNames.map((name) => name.trim().toLowerCase()),
    ).size
    const skillPoints = Math.min(uniqueSkillCount, MAX_SCORED_SKILLS) * 6
    const dsaSolved = dsaEntries.filter((entry) => (
      entry.status === 'Solved' || (entry.status === undefined && entry.solved === true)
    )).length
    const dsaPoints = Math.min(dsaSolved, MAX_SCORED_SOLVED_PROBLEMS) * 3

    const factors = [
      makeFactor({
        key: 'profile',
        label: 'Profile details',
        earned: profilePoints,
        maximum: 40,
        rule: '8 points each for name, university and degree, graduation year, target role, and preferred location.',
        recommendation: missingProfileAreas.length
          ? `Complete these profile details: ${missingProfileAreas.join(', ')}.`
          : '',
        missingAreas: missingProfileAreas,
      }),
      makeFactor({
        key: 'skills',
        label: 'Skills recorded',
        earned: skillPoints,
        maximum: 30,
        rule: '6 points per distinct saved skill, up to 5 skills. Proficiency is recorded but not treated as a verified assessment.',
        recommendation: `Add ${Math.max(0, MAX_SCORED_SKILLS - uniqueSkillCount)} more distinct skill(s) to reach the skill score cap.`,
        missingAreas: uniqueSkillCount < MAX_SCORED_SKILLS ? [`${MAX_SCORED_SKILLS - uniqueSkillCount} more distinct skill(s)`] : [],
      }),
      makeFactor({
        key: 'dsa',
        label: 'Solved DSA problems',
        earned: dsaPoints,
        maximum: 30,
        rule: '3 points per saved solved problem, up to 10 problems.',
        recommendation: `Record ${Math.max(0, MAX_SCORED_SOLVED_PROBLEMS - dsaSolved)} more solved DSA problem(s) to reach the practice score cap.`,
        missingAreas: dsaSolved < MAX_SCORED_SOLVED_PROBLEMS ? [`${MAX_SCORED_SOLVED_PROBLEMS - dsaSolved} more solved DSA problem(s)`] : [],
      }),
    ]
    const score = factors.reduce((total, factor) => total + factor.earned, 0)
    const recommendations = factors
      .filter((factor) => !factor.met)
      .map(({ key, label, recommendation }) => ({ key, label, text: recommendation }))

    return response.status(200).json({
      readiness: {
        score,
        maximumScore: 100,
        scoreType: 'Rule-based estimate from saved profile, skills, and DSA data; not a guarantee of placement.',
        formula: 'Profile details (up to 40) + saved skills (up to 30) + solved DSA problems (up to 30).',
        factors,
        missingAreas: factors.flatMap((factor) => factor.missingAreas),
        recommendations,
        activity: {
          skills: uniqueSkillCount,
          dsaTotal: dsaEntries.length,
          dsaSolved,
        },
      },
    })
  } catch (error) {
    logReadinessError(error)
    return response.status(500).json({ message: 'Unable to calculate placement readiness right now.' })
  }
})

module.exports = router
