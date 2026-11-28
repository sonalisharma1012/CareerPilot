import '@testing-library/jest-dom/vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest, clearAuthToken, getAuthToken } from '../lib/api'
import { ProfilePage, ResumePage, SkillsPage } from './WorkspacePages'
import { Sidebar } from './Dashboard'
import { ProtectedRoute } from '../App'

vi.mock('../lib/api', () => ({
  apiRequest: vi.fn(),
  clearAuthToken: vi.fn(),
  getAuthToken: vi.fn(),
}))

const blankResume = {
  contact: { name: '', email: '', phone: '', location: '', linkedin: '', portfolio: '' },
  education: [],
  skills: [],
  projects: [],
  experience: [],
  certifications: [],
}

describe('authenticated workspace integration surfaces', () => {
  beforeEach(() => {
    apiRequest.mockReset()
    clearAuthToken.mockReset()
    getAuthToken.mockReset()
  })

  it('loads and saves a profile, then reloads the saved server response', async () => {
    let savedUser = {
      id: 'user-1',
      name: 'New Student',
      email: 'student@example.com',
      university: '',
      degree: '',
      graduationYear: '',
      targetRole: '',
      preferredLocation: '',
      portfolioUrl: '',
      careerInterests: [],
    }
    apiRequest.mockImplementation(async (path, options = {}) => {
      if (options.method === 'PUT') {
        savedUser = { ...savedUser, ...options.body }
        return { message: 'Profile updated.', user: savedUser }
      }
      return { user: savedUser }
    })

    const { unmount } = render(<ProfilePage />)
    const university = await screen.findByRole('textbox', { name: 'University' })
    fireEvent.change(university, { target: { value: 'Test University' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))
    await screen.findByText('Profile updated.')
    expect(apiRequest).toHaveBeenCalledWith('/api/users/me', expect.objectContaining({
      method: 'PUT',
      body: expect.objectContaining({ university: 'Test University' }),
    }))

    unmount()
    render(<ProfilePage />)
    expect(await screen.findByDisplayValue('Test University')).toBeInTheDocument()
  })

  it('shows a readable profile load error instead of editable placeholder data', async () => {
    apiRequest.mockRejectedValue(new Error('Backend is unavailable.'))
    render(<ProfilePage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Backend is unavailable.')
    expect(screen.getByRole('button', { name: 'Save profile' })).toBeDisabled()
  })

  it('creates and updates skills using the saved API records', async () => {
    let savedSkills = []
    apiRequest.mockImplementation(async (_path, options = {}) => {
      if (options.method === 'PUT') {
        savedSkills = options.body.skills
        return { message: 'Skills updated.', skills: savedSkills }
      }
      return { skills: savedSkills }
    })
    render(<SkillsPage />)
    const skillName = await screen.findByRole('textbox', { name: 'Skill name *' })
    fireEvent.change(skillName, { target: { value: 'React' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Self-reported proficiency' }), { target: { value: 'Intermediate' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add skill' }))

    expect(await screen.findByText('React')).toBeInTheDocument()
    expect(screen.getByText('Technical · Intermediate')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Self-reported proficiency' }), { target: { value: 'Advanced' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update skill' }))

    await waitFor(() => expect(savedSkills[0].proficiency).toBe('Advanced'))
    expect(screen.getByText('Technical · Advanced')).toBeInTheDocument()
    expect(apiRequest).toHaveBeenCalledTimes(3)
  })

  it('saves real resume fields and previews those saved values', async () => {
    let saved = { ...blankResume, id: null }
    apiRequest.mockImplementation(async (_path, options = {}) => {
      if (options.method === 'PUT') {
        saved = { ...options.body, id: 'resume-1' }
        return { message: 'Resume saved.', resume: saved }
      }
      return { resume: saved }
    })
    render(<ResumePage />)
    fireEvent.change(await screen.findByRole('textbox', { name: 'Full name' }), { target: { value: 'Actual Student' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: 'actual@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add projects' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Project name' }), { target: { value: 'Real Project' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save resume' }))

    await screen.findByText('Resume saved.')
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    expect(await screen.findByRole('heading', { name: 'Actual Student' })).toBeInTheDocument()
    expect(screen.getByText('Real Project')).toBeInTheDocument()
  })

  it('shows deterministic analysis from the server without presenting an AI/ATS score', async () => {
    apiRequest.mockImplementation(async (_path, options = {}) => {
      if (options.method === 'POST') {
        return {
          analysis: {
            method: 'Deterministic text checks; no AI model was used.',
            disclaimer: 'Not an ATS score or guarantee.',
            keywordSummary: {
              jobDescriptionTerms: 2,
              matchedCount: 1,
              matchedKeywords: ['react'],
              missingKeywords: ['testing'],
            },
            sectionChecks: [{ section: 'Projects', found: true }],
            suggestions: [{ type: 'keyword-alignment', text: 'Review missing terms truthfully.' }],
          },
        }
      }
      return { resume: blankResume }
    })
    render(<ResumePage />)
    fireEvent.change(await screen.findByPlaceholderText('Paste your resume text here, or load your saved resume.'), { target: { value: 'Projects: React app' } })
    fireEvent.change(screen.getByPlaceholderText('Paste the job description to compare.'), { target: { value: 'React and testing' } })
    fireEvent.click(screen.getByRole('button', { name: 'Analyze text' }))
    expect(await screen.findByText('Review missing terms truthfully.')).toBeInTheDocument()
    expect(screen.getByText(/Deterministic text checks/)).toBeInTheDocument()
    expect(screen.queryByText(/ATS score:\s*\d+/i)).not.toBeInTheDocument()
  })

  it('clears the client session through the existing logout navigation', () => {
    render(<Sidebar isOpen={false} onClose={() => {}} activeSection="overview" />)
    const logout = screen.getByRole('link', { name: /Log out/i })
    logout.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(logout)
    expect(clearAuthToken).toHaveBeenCalledOnce()
  })

  it('verifies the saved token before revealing a protected route after refresh', async () => {
    getAuthToken.mockReturnValue('valid-session-token')
    apiRequest.mockResolvedValue({ user: { id: 'user-1' } })
    render(<ProtectedRoute><h1>Private workspace</h1></ProtectedRoute>)
    expect(screen.getByRole('status')).toHaveTextContent('Verifying your session')
    expect(await screen.findByRole('heading', { name: 'Private workspace' })).toBeInTheDocument()
    expect(apiRequest).toHaveBeenCalledWith('/api/auth/me', expect.objectContaining({ signal: expect.any(AbortSignal) }))
  })

  it('does not reveal protected content when session verification fails', async () => {
    getAuthToken.mockReturnValue('expired-session-token')
    apiRequest.mockRejectedValue(Object.assign(new Error('Session expired.'), { status: 401 }))
    render(<ProtectedRoute><h1>Private workspace</h1></ProtectedRoute>)
    expect(await screen.findByText('Redirecting to sign in...')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Private workspace' })).not.toBeInTheDocument()
  })
})
