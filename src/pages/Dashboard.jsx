import { useEffect, useState } from 'react'
import { apiRequest, clearAuthToken } from '../lib/api'
import './Dashboard.css'

const navigation = [
  { id: 'overview', path: '/dashboard', label: 'Overview', icon: 'grid' },
  { id: 'jobs', path: '/jobs', label: 'Job tracker', icon: 'briefcase' },
  { id: 'dsa', path: '/dsa', label: 'DSA practice', icon: 'code' },
  { id: 'skills', path: '/skills', label: 'Skill matching', icon: 'spark' },
  { id: 'resume', path: '/resume', label: 'Resume builder', icon: 'file' },
  { id: 'profile', path: '/profile', label: 'My profile', icon: 'user' },
]

const emptyDashboardState = () => ({
  profile: { status: 'loading', value: null, error: '' },
  jobs: { status: 'loading', value: null, error: '' },
  dsa: { status: 'loading', value: null, error: '' },
  skills: { status: 'loading', value: null, error: '' },
  resume: { status: 'loading', value: null, error: '' },
})

function dashboardRequestState(result, field, isValid, label) {
  if (result.status === 'rejected') {
    return {
      status: 'error',
      value: null,
      error: result.reason?.message || `Unable to load ${label}.`,
    }
  }

  const value = result.value?.[field]
  if (!isValid(value)) {
    return {
      status: 'error',
      value: null,
      error: `The server returned invalid ${label} data.`,
    }
  }
  return { status: 'ready', value, error: '' }
}

function useDashboardData() {
  const [data, setData] = useState(emptyDashboardState)
  const [refreshAttempt, setRefreshAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    Promise.allSettled([
      apiRequest('/api/users/me', { signal: controller.signal }),
      apiRequest('/api/jobs', { signal: controller.signal }),
      apiRequest('/api/dsa/stats', { signal: controller.signal }),
      apiRequest('/api/skills', { signal: controller.signal }),
      apiRequest('/api/resume', { signal: controller.signal }),
    ]).then((results) => {
      if (controller.signal.aborted) return
      setData({
        profile: dashboardRequestState(
          results[0],
          'user',
          (user) => Boolean(user && typeof user.id === 'string' && typeof user.name === 'string'),
          'profile',
        ),
        jobs: dashboardRequestState(results[1], 'jobs', Array.isArray, 'applications'),
        dsa: dashboardRequestState(
          results[2],
          'stats',
          (stats) => Boolean(
            stats
            && Number.isFinite(stats.totalProblems)
            && Number.isFinite(stats.solvedCount)
            && stats.statusCounts
            && Number.isFinite(stats.statusCounts.Solved),
          ),
          'DSA progress',
        ),
        skills: dashboardRequestState(results[3], 'skills', Array.isArray, 'skills'),
        resume: dashboardRequestState(
          results[4],
          'resume',
          (resume) => Boolean(resume && Array.isArray(resume.education) && Array.isArray(resume.skills)),
          'resume',
        ),
      })
    })

    return () => controller.abort()
  }, [refreshAttempt])

  function retry() {
    setData(emptyDashboardState())
    setRefreshAttempt((attempt) => attempt + 1)
  }

  return { data, retry }
}

function initialsFor(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'CP'
}

function formatJobDate(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function resumeCompleteness(resume) {
  const sections = [
    Boolean(resume.contact?.name && resume.contact?.email),
    resume.education.some((entry) => entry.school || entry.degree),
    resume.skills.length > 0,
    resume.projects?.some((entry) => entry.name || entry.description),
    resume.experience?.some((entry) => entry.organization || entry.role || entry.description),
    resume.certifications?.some((entry) => entry.name),
  ]
  return Math.round((sections.filter(Boolean).length / sections.length) * 100)
}

function profileCompleteness(profile) {
  const details = [
    Boolean(profile.name?.trim()),
    Boolean(profile.university?.trim() && profile.degree?.trim()),
    Number.isInteger(profile.graduationYear),
    Boolean(profile.targetRole?.trim()),
    Boolean(profile.preferredLocation?.trim()),
  ]
  return Math.round((details.filter(Boolean).length / details.length) * 100)
}

function greetingFor(hour) {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function Icon({ name, className = '' }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    briefcase: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-12 0v2h6v-2" /></>,
    code: <><path d="m8 8-4 4 4 4m8-8 4 4-4 4m-3-10-2 12" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" /></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8m-8 4h8" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" /></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    check: <path d="m5 12 4 4L19 6" />,
  }

  return (
    <svg
      className={`cp-icon ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function Brand({ sidebar = false }) {
  return (
    <a className={`cp-brand${sidebar ? ' cp-brand-sidebar' : ''}`} href="/">
      <span className="cp-brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M5 22.5 15.8 5l4.1 6.6L26 5l-4.5 22H5Z" />
          <path d="M12.2 17.5h8.3" />
        </svg>
      </span>
      <span>career<span>pilot</span></span>
    </a>
  )
}

export function Sidebar({ isOpen, onClose, activeSection, user }) {
  function handleLogout(event) {
    try {
      clearAuthToken()
    } catch (error) {
      event.preventDefault()
      window.alert(error.message)
    }
  }

  return (
    <>
      <button
        type="button"
        className={`cp-sidebar-scrim${isOpen ? ' is-visible' : ''}`}
        aria-label="Close navigation menu"
        onClick={onClose}
        tabIndex={isOpen ? 0 : -1}
      />
      <aside className={`cp-sidebar${isOpen ? ' is-open' : ''}`}>
        <div className="cp-sidebar-top">
          <Brand sidebar />
          <button
            className="cp-sidebar-close"
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            ×
          </button>
        </div>

        <div className="cp-sidebar-label">WORKSPACE</div>
        <nav className="cp-sidebar-nav" aria-label="Dashboard navigation">
          {navigation.map((item) => (
            <a
              className={`cp-sidebar-link${activeSection === item.id ? ' is-active' : ''}`}
              href={item.path}
              key={item.id}
              aria-current={activeSection === item.id ? 'page' : undefined}
              onClick={onClose}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {activeSection === item.id && <span className="cp-active-indicator" />}
            </a>
          ))}
          <a className="cp-sidebar-link" href="/login" onClick={handleLogout}>
            <Icon name="arrow" />
            <span>Log out</span>
          </a>
        </nav>

        <div className="cp-sidebar-bottom">
          <div className="cp-sidebar-tip">
            <span className="cp-tip-icon"><Icon name="spark" /></span>
            <strong>Keep your momentum</strong>
            <p>One focused step today adds up to real progress.</p>
            <a href="/dashboard#weekly-plan" onClick={onClose}>
              View your plan <Icon name="arrow" />
            </a>
          </div>
          <a className="cp-sidebar-profile" href="/profile" onClick={onClose}>
            <span className="cp-user-avatar">{initialsFor(user?.name)}</span>
            <span className="cp-user-meta">
              <strong>{user?.name || 'Your account'}</strong>
              <small>{user?.email || 'Manage your profile'}</small>
            </span>
            <Icon name="chevron" className="cp-profile-chevron" />
          </a>
        </div>
      </aside>
    </>
  )
}

export function Notifications() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="cp-notifications">
      <button
        className="cp-notification-button"
        type="button"
        aria-label="Notifications"
        aria-expanded={isOpen}
        aria-controls="sample-notifications"
        onClick={() => setIsOpen((open) => !open)}
      >
        <Icon name="bell" />
        <span />
      </button>
      {isOpen && (
        <section
          className="cp-notification-popover"
          id="sample-notifications"
          aria-label="Notifications"
        >
          <div className="cp-notification-heading">
            <strong>Notifications</strong>
            <button
              type="button"
              aria-label="Close notifications"
              onClick={() => setIsOpen(false)}
            >
              ×
            </button>
          </div>
          <p>Notifications are not connected yet.</p>
        </section>
      )}
    </div>
  )
}

function MetricCard({ label, value, note, icon, trend, color }) {
  return (
    <article className="cp-metric-card">
      <div className={`cp-metric-icon ${color}`}><Icon name={icon} /></div>
      <span className="cp-metric-label">{label}</span>
      <div className="cp-metric-value">{value}</div>
      <div className="cp-metric-note">
        {trend && <span className="cp-trend">{trend}</span>}
        {note}
      </div>
    </article>
  )
}

function ReadinessCard() {
  const [readiness, setReadiness] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshAttempt, setRefreshAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    Promise.resolve().then(async () => {
      try {
        const result = await apiRequest('/api/readiness', { signal: controller.signal })
        if (!result.readiness || !Array.isArray(result.readiness.factors)) {
          throw new Error('The server returned invalid readiness data.')
        }
        setReadiness(result.readiness)
        setError('')
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(requestError.message || 'Unable to load placement readiness.')
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    })
    return () => controller.abort()
  }, [refreshAttempt])

  const score = readiness?.score

  return (
    <section className="cp-readiness-card" id="readiness">
      <div className="cp-readiness-copy">
        <span className="cp-section-kicker">YOUR PLACEMENT READINESS</span>
        <h2>{score === undefined ? 'Your saved progress, in view.' : `${score}% readiness estimate`}</h2>
        <p>
          {readiness?.scoreType || 'Loading an estimate based on your saved profile, skills, and DSA progress.'}
        </p>
      </div>
      <div
        className="cp-readiness-gauge"
        role="img"
        aria-label={score === undefined ? 'Placement readiness is loading' : `Placement readiness estimate is ${score} percent`}
        style={score === undefined ? undefined : {
          background: `conic-gradient(var(--cp-green) 0deg ${score * 3.6}deg, #d9e2d3 ${score * 3.6}deg 360deg)`,
        }}
      >
        <div className="cp-gauge-inner">
          <strong>{score === undefined ? '—' : <>{score}<span>%</span></>}</strong>
          <small>{isLoading ? 'Loading' : 'Estimate'}</small>
        </div>
      </div>
      <div className="cp-readiness-breakdown">
        {error && (
          <p className="cp-readiness-error" role="alert">
            {error}{' '}
            <button type="button" onClick={() => {
              setIsLoading(true)
              setRefreshAttempt((attempt) => attempt + 1)
            }}>
              Try again
            </button>
          </p>
        )}
        {!error && isLoading && <p role="status">Loading your saved readiness data...</p>}
        {!error && !isLoading && readiness && (
          <>
            <div className="cp-readiness-factors">
              {readiness.factors.map((factor) => (
                <div className="cp-readiness-factor" key={factor.key}>
                  <span><strong>{factor.label}</strong><small>{factor.rule}</small></span>
                  <b>{factor.earned}/{factor.maximum}</b>
                </div>
              ))}
            </div>
            <div className="cp-readiness-recommendations">
              <strong>Areas to complete</strong>
              {readiness.missingAreas.length ? (
                <ul>
                  {readiness.missingAreas.map((area) => <li key={area}>{area}</li>)}
                </ul>
              ) : <p>All formula criteria are met.</p>}
              {readiness.recommendations.length > 0 && <strong className="cp-readiness-recommendation-heading">Recommended next steps</strong>}
              {readiness.recommendations.length ? (
                <ul>
                  {readiness.recommendations.map((item) => (
                    <li key={item.key}>
                      <a href={item.key === 'profile' ? '/profile' : item.key === 'skills' ? '/skills' : '/dsa'}>
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : <p>Keep your saved details current. This estimate is not a guarantee of placement.</p>}
            </div>
          </>
        )}
      </div>
      <div className="cp-readiness-decoration" aria-hidden="true" />
    </section>
  )
}

function ApplicationsPanel({ data, onRetry }) {
  const jobs = data.value || []
  const recentJobs = [...jobs]
    .sort((left, right) => (
      new Date(right.updatedAt || right.createdAt || right.appliedDate).getTime()
      - new Date(left.updatedAt || left.createdAt || left.appliedDate).getTime()
    ))
    .slice(0, 3)

  return (
    <section className="cp-panel cp-applications-panel" id="applications">
      <div className="cp-panel-heading">
        <div>
          <span className="cp-section-kicker">KEEP THINGS MOVING</span>
          <h2>Recent applications</h2>
        </div>
        <a className="cp-panel-action" href="/jobs">
          View all <Icon name="arrow" />
        </a>
      </div>
      <div className="cp-application-list">
        {data.status === 'loading' && <p role="status">Loading your saved applications...</p>}
        {data.status === 'error' && (
          <p role="alert">{data.error} <button type="button" onClick={onRetry}>Try again</button></p>
        )}
        {data.status === 'ready' && recentJobs.length === 0 && (
          <p>No applications are saved yet. <a href="/jobs">Add your first role</a>.</p>
        )}
        {data.status === 'ready' && recentJobs.map((job) => {
          const tone = {
            Saved: 'saved',
            Applied: 'review',
            Assessment: 'assessment',
            Interview: 'interview',
            Offer: 'interview',
          }[job.status] || ''

          return (
            <article className="cp-application-row" key={job.id}>
              <span className="cp-company-avatar lavender">{initialsFor(job.companyName)}</span>
              <div className="cp-application-role">
                <strong>{job.companyName}</strong>
                <span>{job.jobRole}</span>
              </div>
              <span className="cp-application-date">{formatJobDate(job.appliedDate)}</span>
              <span className={`cp-status ${tone}`}>
                <span />
                {job.status}
              </span>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function DsaPanel({ data, onRetry }) {
  const stats = data.value
  const statusCounts = stats?.statusCounts || { 'To Do': 0, Attempted: 0, Solved: 0 }
  const statuses = ['To Do', 'Attempted', 'Solved']
  const maximum = Math.max(...statuses.map((status) => statusCounts[status]), 1)

  return (
    <section className="cp-panel cp-dsa-panel" id="dsa-progress">
      <div className="cp-panel-heading">
        <div>
          <span className="cp-section-kicker">YOUR SAVED PRACTICE</span>
          <h2>DSA practice</h2>
        </div>
        <a className="cp-icon-link" href="/dsa" aria-label="View DSA practice">
          <Icon name="arrow" />
        </a>
      </div>
      <div className="cp-dsa-total">
        <strong>{data.status === 'ready' ? stats.solvedCount : '—'}</strong>
        <span>problems solved</span>
        <span className="cp-dsa-goal">
          {data.status === 'ready' ? `${stats.totalProblems} tracked` : 'Saved progress'}
        </span>
      </div>
      {data.status === 'loading' && <p role="status">Loading your saved DSA progress...</p>}
      {data.status === 'error' && (
        <p role="alert">{data.error} <button type="button" onClick={onRetry}>Try again</button></p>
      )}
      {data.status === 'ready' && (
        <>
          <p className="cp-section-kicker">PROGRESS BY STATUS</p>
          <div
            className="cp-weekly-chart"
            role="img"
            aria-label={statuses.map((status) => `${status}: ${statusCounts[status]}`).join(', ')}
          >
            {statuses.map((status) => (
              <div className="cp-chart-column" key={status}>
                <div className="cp-bar-track">
                  <span
                    className={`cp-bar${status === 'Solved' ? ' is-highlighted' : ''}`}
                    style={{ height: `${statusCounts[status] ? Math.max((statusCounts[status] / maximum) * 100, 4) : 0}%` }}
                  />
                </div>
                <span className="cp-chart-day">{status}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function SkillsPanel({ data, onRetry }) {
  const skills = data.value || []

  return (
    <section className="cp-panel cp-skills-panel" id="skills">
      <div className="cp-panel-heading">
        <div>
          <span className="cp-section-kicker">GROW WITH INTENTION</span>
          <h2>Saved skills</h2>
        </div>
        <a className="cp-panel-action" href="/skills">
          Skill matching <Icon name="arrow" />
        </a>
      </div>
      <div className="cp-skills-list">
        {data.status === 'loading' && <p role="status">Loading your saved skills...</p>}
        {data.status === 'error' && (
          <p role="alert">{data.error} <button type="button" onClick={onRetry}>Try again</button></p>
        )}
        {data.status === 'ready' && skills.length === 0 && (
          <p>No skills are saved yet. <a href="/skills">Add a skill</a>.</p>
        )}
        {data.status === 'ready' && skills.map((skill) => (
          <div className="cp-skill" key={skill.name}>
            <div className="cp-skill-heading">
              <span>{skill.name}</span>
              <strong>{skill.proficiency}</strong>
            </div>
            <small>{skill.category}</small>
          </div>
        ))}
      </div>
    </section>
  )
}

function WorkspaceActionsPanel() {
  return (
    <section className="cp-panel cp-plan-panel" id="weekly-plan">
      <div className="cp-panel-heading">
        <div>
          <span className="cp-section-kicker">YOUR WORKSPACE</span>
          <h2>Choose a next step</h2>
        </div>
      </div>
      <div className="cp-plan-list">
        <a className="cp-plan-row" href="/profile"><span>Update your profile</span><small>Profile</small></a>
        <a className="cp-plan-row" href="/jobs"><span>Review saved applications</span><small>Jobs</small></a>
        <a className="cp-plan-row" href="/dsa"><span>Continue DSA practice</span><small>DSA</small></a>
        <a className="cp-plan-row" href="/resume"><span>Edit your resume</span><small>Resume</small></a>
      </div>
    </section>
  )
}

function ResumePanel({ data, onRetry }) {
  const resume = data.value
  const completeness = resume ? resumeCompleteness(resume) : 0

  return (
    <section className="cp-panel cp-resume-panel" id="resume">
      <div className="cp-resume-icon"><Icon name="file" /></div>
      <span className="cp-section-kicker">RESUME CHECK-IN</span>
      <h2>{data.status === 'ready' ? 'Your saved resume' : 'Resume details'}</h2>
      {data.status === 'loading' && <p role="status">Loading your saved resume...</p>}
      {data.status === 'error' && (
        <p role="alert">{data.error} <button type="button" onClick={onRetry}>Try again</button></p>
      )}
      {data.status === 'ready' && (
        <p>{completeness === 0 ? 'Add details to start building your resume.' : 'Completeness is based on the six sections in your saved resume.'}</p>
      )}
      <div className="cp-resume-progress">
        <div className="cp-skill-heading"><span>Resume completeness</span><strong>{data.status === 'ready' ? `${completeness}%` : '—'}</strong></div>
        <div className="cp-skill-track" role="progressbar" aria-label="Resume completeness" aria-valuenow={data.status === 'ready' ? completeness : 0} aria-valuemin="0" aria-valuemax="100">
          <span className="green" style={{ width: `${data.status === 'ready' ? completeness : 0}%` }} />
        </div>
      </div>
      <a className="cp-panel-action" href="/resume">
        Review your resume <Icon name="arrow" />
      </a>
    </section>
  )
}

function ProfilePanel({ data, onRetry }) {
  const profile = data.value
  const completion = profile ? profileCompleteness(profile) : 0
  const profileSummary = profile
    ? [profile.degree, profile.university, profile.graduationYear].filter(Boolean).join(' · ')
    : ''

  return (
    <section className="cp-panel cp-profile-panel" id="profile">
      <div className="cp-profile-panel-heading">
        <span className="cp-user-avatar cp-user-avatar-large">{initialsFor(profile?.name)}</span>
        <div>
          <span className="cp-section-kicker">YOUR PROFILE</span>
          <h2>{profile?.name || 'Your account'}</h2>
          <p>{profileSummary || profile?.email || 'Add your profile details.'}</p>
        </div>
      </div>
      <div className="cp-profile-completion">
        <span>Profile completeness</span>
        <strong>{data.status === 'ready' ? `${completion}%` : '—'}</strong>
      </div>
      <div className="cp-skill-track" role="progressbar" aria-label="Profile completeness" aria-valuenow={data.status === 'ready' ? completion : 0} aria-valuemin="0" aria-valuemax="100">
        <span className="green" style={{ width: `${data.status === 'ready' ? completion : 0}%` }} />
      </div>
      {data.status === 'loading' && <p role="status">Loading your profile...</p>}
      {data.status === 'error' && <p role="alert">{data.error} <button type="button" onClick={onRetry}>Try again</button></p>}
      {data.status === 'ready' && (
        <span className="cp-profile-hint">
          {completion === 100 ? 'Your readiness profile details are complete.' : 'Complete the profile fields used in the readiness estimate.'}
        </span>
      )}
    </section>
  )
}

function Dashboard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const { data, retry: retryDashboardData } = useDashboardData()
  const profile = data.profile.value
  const jobs = data.jobs.value || []
  const dsaStats = data.dsa.value
  const applicationCount = jobs.filter((job) => job.status !== 'Saved').length
  const interviewCount = jobs.filter((job) => job.status === 'Interview').length
  const offerCount = jobs.filter((job) => job.status === 'Offer').length
  const name = profile?.name?.trim().split(/\s+/)[0] || 'there'
  const [now] = useState(() => new Date())
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now)
  const metricValue = (section, value) => (
    section.status === 'ready' ? value : '—'
  )
  const metricNote = (section, readyNote) => (
    section.status === 'loading'
      ? 'Loading saved records...'
      : section.status === 'error'
        ? 'Could not load saved records'
        : readyNote
  )
  return (
    <div className="cp-dashboard">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activeSection="overview"
        user={profile}
      />
      <main className="cp-main" id="overview">
        <header className="cp-topbar">
          <div className="cp-topbar-left">
            <button
              className="cp-menu-button"
              type="button"
              aria-label="Open dashboard navigation"
              aria-expanded={isSidebarOpen}
              onClick={() => setIsSidebarOpen(true)}
            >
              <span /><span /><span />
            </button>
            <div className="cp-breadcrumb"><span>Workspace</span><Icon name="chevron" /><strong>Overview</strong></div>
          </div>
          <div className="cp-topbar-actions">
            <span className="cp-season-pill"><span /> Placement workspace</span>
            <Notifications />
            <span className="cp-user-avatar cp-topbar-avatar" aria-label={profile?.name || 'Your account'}>
              {initialsFor(profile?.name)}
            </span>
          </div>
        </header>

        <div className="cp-content">
          <section className="cp-welcome">
            <div>
              <span className="cp-section-kicker">{dateLabel}</span>
              <h1>{greetingFor(now.getHours())}, {name} <span>✳</span></h1>
              <p>Your dashboard summarizes information saved to your account.</p>
            </div>
            <a className="cp-primary-button" href="#weekly-plan">
              Choose a next step <Icon name="arrow" />
            </a>
          </section>

          <div className="cp-metrics-grid">
            <MetricCard
              label="Applications"
              value={metricValue(data.jobs, applicationCount)}
              note={metricNote(data.jobs, 'Saved roles with an application status')}
              icon="briefcase"
              color="sage"
            />
            <MetricCard
              label="Interviews"
              value={metricValue(data.jobs, interviewCount)}
              note={metricNote(data.jobs, 'At interview stage')}
              icon="user"
              color="peach"
            />
            <MetricCard
              label="Offers"
              value={metricValue(data.jobs, offerCount)}
              note={metricNote(data.jobs, 'At offer stage')}
              icon="spark"
              color="lavender"
            />
            <MetricCard
              label="DSA problems"
              value={metricValue(data.dsa, dsaStats?.solvedCount)}
              note={metricNote(data.dsa, 'Marked solved in your saved progress')}
              icon="code"
              color="blue"
            />
          </div>

          <ReadinessCard />

          <div className="cp-primary-grid">
            <ApplicationsPanel data={data.jobs} onRetry={retryDashboardData} />
            <DsaPanel data={data.dsa} onRetry={retryDashboardData} />
          </div>

          <div className="cp-secondary-grid">
            <SkillsPanel data={data.skills} onRetry={retryDashboardData} />
            <WorkspaceActionsPanel />
          </div>

          <div className="cp-tertiary-grid">
            <ResumePanel data={data.resume} onRetry={retryDashboardData} />
            <ProfilePanel data={data.profile} onRetry={retryDashboardData} />
          </div>

          <footer className="cp-footer">
            <span>CareerPilot · Your placement journey, with a plan.</span>
            <span>Dashboard figures come from your saved account data.</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default Dashboard
