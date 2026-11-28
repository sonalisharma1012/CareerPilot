import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest, clearAuthToken } from '../lib/api'
import Dashboard from './Dashboard'

vi.mock('../lib/api', () => ({
  apiRequest: vi.fn(),
  clearAuthToken: vi.fn(),
}))

const dashboardResponses = {
  '/api/users/me': {
    user: {
      id: 'user-1',
      name: 'Mira Sen',
      email: 'mira@example.com',
      university: 'State University',
      degree: 'Computer Science',
      graduationYear: 2027,
      targetRole: 'Software Engineer',
      preferredLocation: 'Remote',
    },
  },
  '/api/jobs': {
    jobs: [
      {
        id: 'job-1',
        companyName: 'Example Company',
        jobRole: 'Software Engineer',
        status: 'Interview',
        appliedDate: '2026-10-12T00:00:00.000Z',
      },
      {
        id: 'job-2',
        companyName: 'Saved Company',
        jobRole: 'Frontend Engineer',
        status: 'Saved',
        appliedDate: '2026-10-10T00:00:00.000Z',
      },
      {
        id: 'job-3',
        companyName: 'Offer Company',
        jobRole: 'Developer',
        status: 'Offer',
        appliedDate: '2026-10-08T00:00:00.000Z',
      },
    ],
  },
  '/api/dsa/stats': {
    stats: {
      totalProblems: 4,
      solvedCount: 2,
      statusCounts: { 'To Do': 1, Attempted: 1, Solved: 2 },
    },
  },
  '/api/skills': {
    skills: [{ name: 'React', category: 'Technical', proficiency: 'Intermediate' }],
  },
  '/api/resume': {
    resume: {
      contact: { name: 'Mira Sen', email: 'mira@example.com' },
      education: [{ school: 'State University', degree: 'Computer Science' }],
      skills: ['React'],
      projects: [],
      experience: [],
      certifications: [],
    },
  },
  '/api/readiness': {
    readiness: {
      score: 42,
      scoreType: 'Rule-based estimate from saved data; not a guarantee of placement.',
      factors: [],
      missingAreas: [],
      recommendations: [],
    },
  },
}

describe('dashboard account data', () => {
  beforeEach(() => {
    apiRequest.mockReset()
    clearAuthToken.mockReset()
    apiRequest.mockImplementation(async (path) => dashboardResponses[path])
  })

  it('renders account profile, job, DSA, skill, resume, and readiness data from the API', async () => {
    render(<Dashboard />)

    expect(await screen.findByText('Example Company')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mira Sen' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Saved skills' })).toBeInTheDocument()
    expect(screen.getByText('React')).toBeInTheDocument()
    expect(screen.getByText('42% readiness estimate')).toBeInTheDocument()
    expect(screen.getByText('Saved Company')).toBeInTheDocument()
    expect(screen.getByText('Offer Company')).toBeInTheDocument()
    expect(screen.queryByText('Ava Morgan')).not.toBeInTheDocument()
    expect(screen.queryByText('Atlassian')).not.toBeInTheDocument()

    const metricValue = (label) => (
      screen.getByText(label, { exact: true })
        .parentElement.querySelector('.cp-metric-value').textContent
    )
    await waitFor(() => {
      expect(metricValue('Applications')).toBe('2')
      expect(metricValue('Interviews')).toBe('1')
      expect(metricValue('Offers')).toBe('1')
      expect(metricValue('DSA problems')).toBe('2')
    })
  })

  it('shows a service error without turning failed application loading into a zero count', async () => {
    apiRequest.mockImplementation(async (path) => {
      if (path === '/api/jobs') throw new Error('Jobs service unavailable.')
      return dashboardResponses[path]
    })
    render(<Dashboard />)

    expect(await screen.findByText('Jobs service unavailable.')).toBeInTheDocument()
    expect(screen.queryByText('No applications are saved yet.')).not.toBeInTheDocument()
    expect(
      screen.getByText('Applications', { exact: true })
        .parentElement.querySelector('.cp-metric-value'),
    ).toHaveTextContent('—')

    fireEvent.click(screen.getAllByRole('button', { name: 'Try again' })[0])
    await waitFor(() => {
      expect(apiRequest).toHaveBeenCalledWith('/api/jobs', expect.objectContaining({
        signal: expect.any(AbortSignal),
      }))
    })
  })
})
