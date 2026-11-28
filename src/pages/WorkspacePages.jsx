import { useCallback, useEffect, useState } from 'react'
import { Icon, Notifications, Sidebar } from './Dashboard'
import { apiRequest } from '../lib/api'
import './WorkspacePages.css'

const emptyProfile = {
  name: '',
  email: '',
  university: '',
  degree: '',
  graduationYear: '',
  targetRole: '',
  preferredLocation: '',
  portfolioUrl: '',
  careerInterests: [],
}

const emptyResume = {
  contact: { name: '', email: '', phone: '', location: '', linkedin: '', portfolio: '' },
  education: [],
  skills: [],
  projects: [],
  experience: [],
  certifications: [],
}

const resumeEntryFields = {
  education: [
    ['school', 'School / university'], ['degree', 'Degree'], ['location', 'Location'],
    ['startDate', 'Start date'], ['endDate', 'End date'], ['details', 'Details'],
  ],
  projects: [
    ['name', 'Project name'], ['description', 'Description'], ['technologies', 'Technologies'], ['link', 'Project link'],
  ],
  experience: [
    ['organization', 'Organization'], ['role', 'Role'], ['location', 'Location'],
    ['startDate', 'Start date'], ['endDate', 'End date'], ['description', 'Description'],
  ],
  certifications: [
    ['name', 'Certification'], ['issuer', 'Issuer'], ['date', 'Date'], ['credentialUrl', 'Credential link'],
  ],
}

function ResumeEntryEditor({ section, entries, onChange, onAdd, onRemove }) {
  const labels = {
    education: 'Education',
    projects: 'Projects',
    experience: 'Experience',
    certifications: 'Certifications',
  }
  return (
    <section className="wp-resume-editor-section">
      <div className="wp-resume-editor-heading">
        <h3>{labels[section]}</h3>
        <button className="wp-outline-button" type="button" onClick={() => onAdd(section)}>Add {labels[section].toLowerCase()}</button>
      </div>
      {entries.length === 0 && <p className="wp-form-hint">Nothing added yet.</p>}
      {entries.map((entry, index) => (
        <fieldset className="wp-resume-entry" key={`${section}-${index}`}>
          <legend>{labels[section]} {index + 1}</legend>
          <div className="wp-resume-entry-grid">
            {resumeEntryFields[section].map(([field, label]) => {
              const multiline = ['details', 'description'].includes(field)
              const url = ['link', 'credentialUrl'].includes(field)
              return (
                <label className={`wp-field${multiline ? ' wp-resume-entry-wide' : ''}`} key={field}>
                  <span>{label}</span>
                  {multiline ? (
                    <textarea
                      value={entry[field] || ''}
                      onChange={(event) => onChange(section, index, field, event.target.value)}
                      maxLength={3000}
                      rows={3}
                    />
                  ) : (
                    <input
                      type={url ? 'url' : 'text'}
                      value={entry[field] || ''}
                      onChange={(event) => onChange(section, index, field, event.target.value)}
                      maxLength={url ? 2048 : 150}
                      placeholder={url ? 'https://' : ''}
                    />
                  )}
                </label>
              )
            })}
          </div>
          <button className="wp-outline-button wp-delete-button" type="button" onClick={() => onRemove(section, index)}>Remove</button>
        </fieldset>
      ))}
    </section>
  )
}

function WorkspaceLayout({
  active,
  eyebrow,
  title,
  description,
  children,
  actions,
  footerNote = 'All information shown is sample data.',
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  return (
    <div className="cp-dashboard">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activeSection={active}
      />
      <main className="cp-main">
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
            <div className="cp-breadcrumb">
              <a href="/dashboard">Workspace</a>
              <Icon name="chevron" />
              <strong>{title}</strong>
            </div>
          </div>
          <div className="cp-topbar-actions">
            <span className="cp-season-pill"><span /> Placement workspace</span>
            <Notifications />
            <span className="cp-user-avatar cp-topbar-avatar" aria-label="Your account">CP</span>
          </div>
        </header>

        <div className="cp-content wp-content">
          <header className="wp-page-heading">
            <div>
              <span className="cp-section-kicker">{eyebrow}</span>
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            {actions && <div className="wp-page-actions">{actions}</div>}
          </header>
          {children}
          <footer className="cp-footer wp-footer">
            <span>CareerPilot · Your placement journey, with a plan.</span>
            <span>{footerNote}</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

function PagePanel({ title, kicker, action, children, className = '' }) {
  return (
    <section className={`cp-panel wp-panel ${className}`}>
      {(title || kicker || action) && (
        <div className="cp-panel-heading">
          <div>
            {kicker && <span className="cp-section-kicker">{kicker}</span>}
            {title && <h2>{title}</h2>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

function PageStat({ label, value, note, icon, tone = 'sage' }) {
  return (
    <article className="cp-metric-card wp-stat">
      <div className={`cp-metric-icon ${tone}`}><Icon name={icon} /></div>
      <span className="cp-metric-label">{label}</span>
      <strong className="cp-metric-value">{value}</strong>
      <span className="cp-metric-note">{note}</span>
    </article>
  )
}

function ProgressBar({ label, value, color = 'green', note }) {
  return (
    <div className="wp-progress-item">
      <div className="cp-skill-heading">
        <span>{label}{note && <small>{note}</small>}</span>
        <strong>{value}%</strong>
      </div>
      <div
        className="cp-skill-track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <span className={color} style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

function FilterTabs({ items, selected, onSelect, label }) {
  return (
    <div className="wp-filter-tabs" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          type="button"
          className={selected === item ? 'is-selected' : ''}
          key={item}
          aria-pressed={selected === item}
          onClick={() => onSelect(item)}
        >
          {item}
        </button>
      ))}
    </div>
  )
}

const jobStatuses = [
  'Saved',
  'Applied',
  'Assessment',
  'Interview',
  'Offer',
  'Rejected',
  'Withdrawn',
]

function jobStatusTone(status) {
  if (status === 'Saved') return 'saved'
  if (status === 'Assessment' || status === 'Offer') return 'assessment'
  if (status === 'Interview') return 'interview'
  if (status === 'Applied') return 'review'
  return ''
}

function formatJobDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

async function requestJobs(signal) {
  const result = await apiRequest('/api/jobs', { signal })
  if (!Array.isArray(result.jobs)) {
    throw new Error('Server response mein applications list nahi mili.')
  }
  return result.jobs
}

function JobForm({ job, isSaving, onCancel, onSave }) {
  const [form, setForm] = useState(() => ({
    companyName: job?.companyName || '',
    jobRole: job?.jobRole || '',
    status: job?.status || 'Applied',
    appliedDate: job?.appliedDate
      ? new Date(job.appliedDate).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    jobLink: job?.jobLink || '',
    location: job?.location || '',
    notes: job?.notes || '',
  }))
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  function updateField(event) {
    setError('')
    setFieldErrors((current) => ({ ...current, [event.target.name]: '' }))
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setFieldErrors({})
    try {
      await onSave({
        ...form,
        appliedDate: new Date(`${form.appliedDate}T00:00:00.000Z`).toISOString(),
      })
    } catch (requestError) {
      setError(requestError.message || 'Application save nahi ho saki.')
      const errors = {}
      for (const item of requestError.fields || []) {
        if (item.field && item.message) errors[item.field] = item.message
      }
      setFieldErrors(errors)
    }
  }

  function field(name, label, options = {}) {
    const { required = false, type = 'text', maxLength, placeholder } = options
    return (
      <label className="wp-job-field" key={name}>
        <span>{label}{required ? ' *' : ''}</span>
        <input
          name={name}
          type={type}
          value={form[name]}
          onChange={updateField}
          required={required}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={Boolean(fieldErrors[name])}
        />
        {fieldErrors[name] && <small>{fieldErrors[name]}</small>}
      </label>
    )
  }

  return (
    <form className="wp-job-form" onSubmit={handleSubmit}>
      <div className="wp-job-form-grid">
        {field('companyName', 'Company', { required: true, maxLength: 150 })}
        {field('jobRole', 'Job role', { required: true, maxLength: 150 })}
        <label className="wp-job-field">
          <span>Status *</span>
          <select name="status" value={form.status} onChange={updateField} required>
            {jobStatuses.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        {field('appliedDate', 'Applied date', { required: true, type: 'date' })}
        {field('location', 'Location', { maxLength: 150, placeholder: 'e.g. Remote' })}
        {field('jobLink', 'Job link', { type: 'url', maxLength: 2048, placeholder: 'https://' })}
        <label className="wp-job-field wp-job-notes">
          <span>Notes</span>
          <textarea
            name="notes"
            value={form.notes}
            onChange={updateField}
            maxLength={5000}
            rows={3}
          />
          {fieldErrors.notes && <small>{fieldErrors.notes}</small>}
        </label>
      </div>
      {error && (
        <p className="wp-job-form-error" role="alert">
          {error}
          {error.includes('Sign in') && <> <a href="/login">Sign in</a></>}
        </p>
      )}
      <div className="wp-job-form-actions">
        <button className="wp-outline-button" type="button" onClick={onCancel} disabled={isSaving}>
          Cancel
        </button>
        <button className="cp-primary-button" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : job ? 'Save changes' : 'Add application'}
        </button>
      </div>
    </form>
  )
}

function JobsPage() {
  const [jobs, setJobs] = useState([])
  const [filter, setFilter] = useState('All')
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [formJob, setFormJob] = useState(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingJobId, setDeletingJobId] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  const loadJobs = useCallback(async (signal) => {
    setIsLoading(true)
    setLoadError('')
    try {
      setJobs(await requestJobs(signal))
    } catch (error) {
      if (error.name !== 'AbortError') {
        setLoadError(error.message || 'Applications load nahi ho sakin.')
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    requestJobs(controller.signal)
      .then(setJobs)
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setLoadError(error.message || 'Applications load nahi ho sakin.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [])

  async function saveJob(payload) {
    setIsSaving(true)
    setActionError('')
    setNotice('')
    const isEditing = Boolean(formJob?.id)
    try {
      const result = await apiRequest(
        isEditing ? `/api/jobs/${encodeURIComponent(formJob.id)}` : '/api/jobs',
        { method: isEditing ? 'PUT' : 'POST', body: payload },
      )
      if (!result.job?.id) {
        throw new Error('Server response mein saved application nahi mili.')
      }
      setJobs((current) => (
        isEditing
          ? current.map((item) => item.id === result.job.id ? result.job : item)
          : [result.job, ...current]
      ))
      setNotice(result.message || (isEditing ? 'Application updated.' : 'Application added.'))
      setIsFormOpen(false)
      setFormJob(null)
    } finally {
      setIsSaving(false)
    }
  }

  async function deleteJob(job) {
    if (!window.confirm(`Delete ${job.companyName} — ${job.jobRole}?`)) return
    setDeletingJobId(job.id)
    setActionError('')
    setNotice('')
    try {
      const result = await apiRequest(`/api/jobs/${encodeURIComponent(job.id)}`, {
        method: 'DELETE',
      })
      setJobs((current) => current.filter((item) => item.id !== job.id))
      setNotice(result.message || 'Application deleted.')
    } catch (error) {
      setActionError(error.message || 'Application delete nahi ho saki.')
    } finally {
      setDeletingJobId('')
    }
  }

  function editJob(job) {
    setActionError('')
    setNotice('')
    setFormJob(job)
    setIsFormOpen(true)
  }

  function addJob() {
    setActionError('')
    setNotice('')
    setFormJob(null)
    setIsFormOpen(true)
  }

  const filteredJobs = filter === 'All'
    ? jobs
    : jobs.filter((job) => job.status === filter)
  const filters = ['All', ...jobStatuses]
  const applicationCount = jobs.filter((job) => job.status !== 'Saved').length
  const interviewCount = jobs.filter((job) => job.status === 'Interview').length
  const offerCount = jobs.filter((job) => job.status === 'Offer').length
  const savedCount = jobs.filter((job) => job.status === 'Saved').length

  return (
    <WorkspaceLayout
      active="jobs"
      eyebrow="YOUR SEARCH, ORGANIZED"
      title="Job tracker"
      description="Keep applications, conversations, and next steps in one place."
      footerNote="Your applications are saved to your account."
      actions={(
        <button className="cp-primary-button" type="button" onClick={addJob}>
          Add application <Icon name="arrow" />
        </button>
      )}
    >
      <div className="wp-stats-grid">
        <PageStat label="Applications" value={applicationCount} note="Excludes saved roles" icon="briefcase" />
        <PageStat label="Interviews" value={interviewCount} note="Interview stage" icon="user" tone="peach" />
        <PageStat label="Offers" value={offerCount} note="Offer stage" icon="check" tone="lavender" />
        <PageStat label="Saved roles" value={savedCount} note="Ready when you are" icon="file" tone="blue" />
      </div>

      <PagePanel
        className="wp-table-panel"
        kicker="RECENT ACTIVITY"
        title="Your applications"
        action={(
          <button
            className="wp-outline-button"
            type="button"
            onClick={() => loadJobs()}
            disabled={isLoading}
          >
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        )}
      >
        <FilterTabs items={filters} selected={filter} onSelect={setFilter} label="Filter applications" />
        {notice && <p className="wp-job-notice" role="status">{notice}</p>}
        {actionError && (
          <p className="wp-job-form-error" role="alert">
            {actionError}
            {actionError.includes('Sign in') && <> <a href="/login">Sign in</a></>}
          </p>
        )}
        {isFormOpen && (
          <section className="wp-job-editor" aria-label={formJob ? 'Edit application' : 'Add application'}>
            <div className="wp-job-editor-heading">
              <h3>{formJob ? 'Update application' : 'Add an application'}</h3>
              <button
                className="wp-outline-button"
                type="button"
                onClick={() => {
                  setIsFormOpen(false)
                  setFormJob(null)
                }}
                disabled={isSaving}
              >
                Close
              </button>
            </div>
            <JobForm
              key={formJob?.id || 'new-job'}
              job={formJob}
              isSaving={isSaving}
              onCancel={() => {
                setIsFormOpen(false)
                setFormJob(null)
              }}
              onSave={saveJob}
            />
          </section>
        )}
        <div className="wp-job-table-wrap" id="job-list">
          <table className="wp-job-table">
            <thead>
              <tr>
                <th scope="col">Company &amp; role</th>
                <th scope="col">Applied date</th>
                <th scope="col">Status</th>
                <th scope="col">Location</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {!isLoading && !loadError && filteredJobs.map((job) => {
                const tone = jobStatusTone(job.status)
                return (
                  <tr key={job.id}>
                    <td>
                      <div className="wp-company-cell">
                        <span className={`cp-company-avatar ${tone}`}>{job.companyName.slice(0, 1).toUpperCase()}</span>
                        <span><strong>{job.companyName}</strong><small>{job.jobRole}</small></span>
                      </div>
                    </td>
                    <td>{formatJobDate(job.appliedDate)}</td>
                    <td><span className={`cp-status ${tone}`}><span />{job.status}</span></td>
                    <td>{job.location || '—'}</td>
                    <td>
                      <div className="wp-job-row-actions">
                        <button className="wp-outline-button" type="button" onClick={() => editJob(job)}>
                          Edit
                        </button>
                        <button
                          className="wp-outline-button wp-delete-button"
                          type="button"
                          onClick={() => deleteJob(job)}
                          disabled={deletingJobId === job.id}
                        >
                          {deletingJobId === job.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {isLoading && <p className="wp-empty-state" role="status">Loading your applications...</p>}
          {!isLoading && loadError && (
            <div className="wp-empty-state wp-job-load-error" role="alert">
              <p>{loadError}</p>
              {loadError.includes('Sign in') && <a className="wp-inline-link" href="/login">Sign in to continue</a>}
              <button className="wp-outline-button" type="button" onClick={() => loadJobs()}>
                Try again
              </button>
            </div>
          )}
          {!isLoading && !loadError && filteredJobs.length === 0 && (
            <div className="wp-empty-state">
              <p>{jobs.length === 0 ? 'Aapki applications abhi nahi hain.' : `No applications with status "${filter}".`}</p>
              {jobs.length === 0 && (
                <button className="wp-inline-link wp-empty-add" type="button" onClick={addJob}>
                  Add your first application
                </button>
              )}
            </div>
          )}
        </div>
      </PagePanel>
    </WorkspaceLayout>
  )
}

const dsaStatuses = ['To Do', 'Attempted', 'Solved']
const dsaDifficulties = ['Easy', 'Medium', 'Hard']

function dsaStatus(entry) {
  return entry.status || (entry.solved ? 'Solved' : 'To Do')
}

function formatDsaDate(value) {
  if (!value) return 'No solved date'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Invalid date'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

async function requestDsaData(signal) {
  const [entryResult, statsResult] = await Promise.all([
    apiRequest('/api/dsa', { signal }),
    apiRequest('/api/dsa/stats', { signal }),
  ])
  if (!Array.isArray(entryResult.entries) || !statsResult.stats) {
    throw new Error('The server did not return valid DSA progress data.')
  }
  return { entries: entryResult.entries, stats: statsResult.stats }
}

function DsaForm({ entry, isSaving, onCancel, onSave }) {
  const [form, setForm] = useState(() => ({
    problemTitle: entry?.problemTitle || '',
    platform: entry?.platform || '',
    topic: entry?.topic || '',
    difficulty: entry?.difficulty || 'Easy',
    status: entry ? dsaStatus(entry) : 'To Do',
    dateSolved: entry?.dateSolved
      ? new Date(entry.dateSolved).toISOString().slice(0, 10)
      : '',
    problemUrl: entry?.problemUrl || '',
    notes: entry?.notes || '',
  }))
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  function updateField(event) {
    setError('')
    setFieldErrors((current) => ({ ...current, [event.target.name]: '' }))
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setFieldErrors({})
    try {
      await onSave({
        problemTitle: form.problemTitle.trim(),
        platform: form.platform.trim(),
        topic: form.topic.trim(),
        difficulty: form.difficulty,
        status: form.status,
        dateSolved: form.status === 'Solved' && form.dateSolved
          ? new Date(`${form.dateSolved}T00:00:00.000Z`).toISOString()
          : null,
        problemUrl: form.problemUrl.trim(),
        notes: form.notes.trim(),
      })
    } catch (saveError) {
      setError(saveError.message || 'Unable to save DSA progress.')
      const errors = {}
      for (const item of saveError.fields || []) {
        if (item.field && item.message) errors[item.field] = item.message
      }
      setFieldErrors(errors)
    }
  }

  function textField(name, label, options = {}) {
    const { required = false, type = 'text', maxLength, placeholder } = options
    return (
      <label className="wp-job-field" key={name}>
        <span>{label}{required ? ' *' : ''}</span>
        <input
          name={name}
          type={type}
          value={form[name]}
          onChange={updateField}
          required={required}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={Boolean(fieldErrors[name])}
        />
        {fieldErrors[name] && <small>{fieldErrors[name]}</small>}
      </label>
    )
  }

  return (
    <form className="wp-job-editor wp-dsa-editor" onSubmit={handleSubmit}>
      <div className="wp-job-editor-heading">
        <h3>{entry ? 'Update problem progress' : 'Add a problem'}</h3>
        <button className="wp-outline-button" type="button" onClick={onCancel} disabled={isSaving}>
          Close
        </button>
      </div>
      <div className="wp-job-form-grid">
        {textField('problemTitle', 'Problem title', { required: true, maxLength: 200 })}
        {textField('platform', 'Platform', { required: true, maxLength: 100, placeholder: 'e.g. LeetCode' })}
        {textField('topic', 'Topic', { required: true, maxLength: 100, placeholder: 'e.g. Arrays' })}
        <label className="wp-job-field">
          <span>Difficulty *</span>
          <select name="difficulty" value={form.difficulty} onChange={updateField} required>
            {dsaDifficulties.map((difficulty) => <option key={difficulty}>{difficulty}</option>)}
          </select>
          {fieldErrors.difficulty && <small>{fieldErrors.difficulty}</small>}
        </label>
        <label className="wp-job-field">
          <span>Status *</span>
          <select name="status" value={form.status} onChange={updateField} required>
            {dsaStatuses.map((status) => <option key={status}>{status}</option>)}
          </select>
          {fieldErrors.status && <small>{fieldErrors.status}</small>}
        </label>
        {textField('dateSolved', 'Solved date', { type: 'date' })}
        {textField('problemUrl', 'Problem link', { type: 'url', maxLength: 2048, placeholder: 'https://' })}
        <label className="wp-job-field wp-job-notes">
          <span>Notes</span>
          <textarea name="notes" value={form.notes} onChange={updateField} maxLength={5000} rows={3} />
          {fieldErrors.notes && <small>{fieldErrors.notes}</small>}
        </label>
      </div>
      {error && <p className="wp-job-form-error" role="alert">{error}</p>}
      <div className="wp-job-form-actions">
        <button className="wp-outline-button" type="button" onClick={onCancel} disabled={isSaving}>
          Cancel
        </button>
        <button className="cp-primary-button" type="submit" disabled={isSaving}>
          {isSaving ? 'Saving...' : entry ? 'Save progress' : 'Add problem'}
        </button>
      </div>
    </form>
  )
}

function DsaPage() {
  const [entries, setEntries] = useState([])
  const [stats, setStats] = useState(null)
  const [topic, setTopic] = useState('All topics')
  const [difficulty, setDifficulty] = useState('All difficulties')
  const [status, setStatus] = useState('All statuses')
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formEntry, setFormEntry] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshAttempt, setRefreshAttempt] = useState(0)

  const loadDsa = useCallback(async (signal) => {
    try {
      const result = await requestDsaData(signal)
      setEntries(result.entries)
      setStats(result.stats)
      setLoadError('')
      return true
    } catch (error) {
      if (error.name !== 'AbortError') {
        setLoadError(error.message || 'Unable to load DSA progress.')
      }
      return false
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    Promise.resolve().then(() => loadDsa(controller.signal))
    return () => controller.abort()
  }, [loadDsa, refreshAttempt])

  async function saveEntry(payload) {
    setIsSaving(true)
    setActionError('')
    setNotice('')
    const editing = Boolean(formEntry?.id)
    try {
      const result = await apiRequest(
        editing ? `/api/dsa/${encodeURIComponent(formEntry.id)}` : '/api/dsa',
        { method: editing ? 'PUT' : 'POST', body: payload },
      )
      if (!result.entry?.id) {
        throw new Error('The server did not return the saved problem.')
      }
      setEntries((current) => (
        editing
          ? current.map((item) => item.id === result.entry.id ? result.entry : item)
          : [result.entry, ...current]
      ))
      setNotice(result.message || (editing ? 'Problem progress updated.' : 'Problem added.'))
      setIsFormOpen(false)
      setFormEntry(null)
      await loadDsa()
    } catch (error) {
      setActionError(error.message || 'Unable to save DSA progress.')
    } finally {
      setIsSaving(false)
    }
  }

  async function deleteEntry(entry) {
    if (!window.confirm(`Remove ${entry.problemTitle} from your progress?`)) return
    setDeletingId(entry.id)
    setActionError('')
    setNotice('')
    try {
      const result = await apiRequest(`/api/dsa/${encodeURIComponent(entry.id)}`, {
        method: 'DELETE',
      })
      setEntries((current) => current.filter((item) => item.id !== entry.id))
      setNotice(result.message || 'Problem progress deleted.')
      await loadDsa()
    } catch (error) {
      setActionError(error.message || 'Unable to delete DSA progress.')
    } finally {
      setDeletingId('')
    }
  }

  function addEntry() {
    setActionError('')
    setNotice('')
    setFormEntry(null)
    setIsFormOpen(true)
  }

  function editEntry(entry) {
    setActionError('')
    setNotice('')
    setFormEntry(entry)
    setIsFormOpen(true)
  }

  function refreshDsa() {
    setIsLoading(true)
    setRefreshAttempt((current) => current + 1)
  }

  const topics = ['All topics', ...new Set(entries.map((entry) => entry.topic).sort())]
  const visibleEntries = entries.filter((entry) => (
    (topic === 'All topics' || entry.topic === topic)
    && (difficulty === 'All difficulties' || entry.difficulty === difficulty)
    && (status === 'All statuses' || dsaStatus(entry) === status)
  ))
  const difficultyProgress = stats?.difficultyProgress || {}
  const statusCounts = stats?.statusCounts || { 'To Do': 0, Attempted: 0, Solved: 0 }
  const totalProblems = stats?.totalProblems || 0
  const solvedCount = stats?.solvedCount || 0
  const statusPercent = (value) => totalProblems
    ? Math.round((value / totalProblems) * 100)
    : 0

  return (
    <WorkspaceLayout
      active="dsa"
      eyebrow="PRACTICE WITH PURPOSE"
      title="DSA practice"
      description="Track your own problems and keep your progress grounded in what you have saved."
      footerNote="Progress is loaded from your account."
      actions={(
        <button className="cp-primary-button" type="button" onClick={addEntry}>
          Add problem <Icon name="arrow" />
        </button>
      )}
    >
      <div className="wp-stats-grid">
        <PageStat label="Problems solved" value={isLoading && !stats ? '—' : solvedCount} note="Marked solved" icon="code" />
        <PageStat label="Problems tracked" value={isLoading && !stats ? '—' : totalProblems} note="Saved to your account" icon="grid" tone="blue" />
        <PageStat label="Attempted" value={isLoading && !stats ? '—' : statusCounts.Attempted} note="Still in progress" icon="spark" tone="peach" />
        <PageStat label="Topics covered" value={isLoading && !stats ? '—' : new Set(entries.map((entry) => entry.topic)).size} note="Topics in your list" icon="user" tone="lavender" />
      </div>

      {notice && <p className="wp-job-notice" role="status">{notice}</p>}
      {actionError && <p className="wp-job-form-error" role="alert">{actionError}</p>}
      {isFormOpen && (
        <DsaForm
          key={formEntry?.id || 'new-dsa-entry'}
          entry={formEntry}
          isSaving={isSaving}
          onCancel={() => {
            setIsFormOpen(false)
            setFormEntry(null)
          }}
          onSave={saveEntry}
        />
      )}

      <div className="wp-dsa-grid">
        <PagePanel className="wp-topic-panel" kicker="YOUR SAVED PROGRESS" title="Progress by difficulty">
          {dsaDifficulties.map((level, index) => {
            const item = difficultyProgress[level] || { total: 0, solved: 0 }
            const value = item.total ? Math.round((item.solved / item.total) * 100) : 0
            return (
              <ProgressBar
                key={level}
                label={level}
                value={value}
                color={['green', 'blue', 'purple'][index]}
                note={`${item.solved} solved / ${item.total} tracked`}
              />
            )
          })}
          <p className="wp-data-note">Solved totals match the saved entries returned by the DSA stats endpoint.</p>
        </PagePanel>
        <PagePanel className="wp-streak-panel" kicker="YOUR TRACKED STATUS" title="Problem summary">
          {dsaStatuses.map((state, index) => (
            <ProgressBar
              key={state}
              label={state}
              value={statusPercent(statusCounts[state])}
              color={['orange', 'blue', 'green'][index]}
              note={`${statusCounts[state]} of ${totalProblems}`}
            />
          ))}
          <div className="wp-week-total">
            <strong>{solvedCount}</strong>
            <span>of {totalProblems} tracked problems solved</span>
          </div>
        </PagePanel>
      </div>

      <PagePanel className="wp-problems-panel" kicker="YOUR PRACTICE LIST" title="Tracked problems">
        <div className="wp-dsa-filters">
          <label className="wp-job-field">
            <span>Topic</span>
            <select value={topic} onChange={(event) => setTopic(event.target.value)}>
              {topics.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="wp-job-field">
            <span>Difficulty</span>
            <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
              <option>All difficulties</option>
              {dsaDifficulties.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="wp-job-field">
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option>All statuses</option>
              {dsaStatuses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <button
            className="wp-outline-button"
            type="button"
            onClick={refreshDsa}
            disabled={isLoading}
          >
            {isLoading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        {loadError && (
          <div className="wp-empty-state wp-job-load-error" role="alert">
            <p>{loadError}</p>
            <button className="wp-outline-button" type="button" onClick={refreshDsa}>
              Try again
            </button>
          </div>
        )}
        {isLoading && <p className="wp-empty-state" role="status">Loading your saved problems...</p>}
        {!isLoading && !loadError && entries.length === 0 && (
          <div className="wp-empty-state">
            <p>No DSA problems are saved yet. Add a problem to start tracking your progress.</p>
            <button className="wp-inline-link wp-empty-add" type="button" onClick={addEntry}>Add your first problem</button>
          </div>
        )}
        {!isLoading && !loadError && entries.length > 0 && visibleEntries.length === 0 && (
          <p className="wp-empty-state">No saved problems match these filters.</p>
        )}
        {!isLoading && !loadError && visibleEntries.length > 0 && (
          <div className="wp-problem-list" id="problem-list">
            {visibleEntries.map((entry) => {
              const currentStatus = dsaStatus(entry)
              return (
                <article className="wp-problem-row" key={entry.id}>
                  <span className={`wp-problem-state${currentStatus === 'Solved' ? ' is-solved' : ''}`}>
                    {currentStatus === 'Solved' ? <Icon name="check" /> : ''}
                  </span>
                  <div className="wp-problem-name">
                    <strong>{entry.problemTitle}</strong>
                    <small>{entry.topic} · {entry.platform} · {formatDsaDate(entry.dateSolved)}</small>
                  </div>
                  <span className={`wp-difficulty ${entry.difficulty.toLowerCase()}`}>{entry.difficulty}</span>
                  <span className={`wp-problem-status ${currentStatus.toLowerCase().replace(' ', '-')}`}>{currentStatus}</span>
                  <div className="wp-dsa-row-actions">
                    <button className="wp-outline-button" type="button" onClick={() => editEntry(entry)}>Edit</button>
                    <button
                      className="wp-outline-button wp-delete-button"
                      type="button"
                      onClick={() => deleteEntry(entry)}
                      disabled={deletingId === entry.id}
                    >
                      {deletingId === entry.id ? 'Removing...' : 'Remove'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </PagePanel>
    </WorkspaceLayout>
  )
}

function ResumePage() {
  const [showPreview, setShowPreview] = useState(false)
  const [resume, setResume] = useState(emptyResume)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshAttempt, setRefreshAttempt] = useState(0)
  const [resumeText, setResumeText] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState('')
  const [analysisNotice, setAnalysisNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    Promise.resolve().then(async () => {
      try {
        const result = await apiRequest('/api/resume', { signal: controller.signal })
        if (!result.resume) throw new Error('The server did not return resume data.')
        setResume({
          ...emptyResume,
          ...result.resume,
          contact: { ...emptyResume.contact, ...result.resume.contact },
        })
        setLoadError('')
      } catch (error) {
        if (error.name !== 'AbortError') setLoadError(error.message || 'Unable to load your resume.')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    })
    return () => controller.abort()
  }, [refreshAttempt])

  function updateContact(field, value) {
    setResume((current) => ({ ...current, contact: { ...current.contact, [field]: value } }))
    setNotice('')
  }

  function updateEntry(section, index, field, value) {
    setResume((current) => ({
      ...current,
      [section]: current[section].map((entry, itemIndex) => (
        itemIndex === index ? { ...entry, [field]: value } : entry
      )),
    }))
    setNotice('')
  }

  function addEntry(section) {
    const fields = resumeEntryFields[section].map(([field]) => field)
    const entry = Object.fromEntries(fields.map((field) => [field, '']))
    setResume((current) => ({ ...current, [section]: [...current[section], entry] }))
  }

  function removeEntry(section, index) {
    setResume((current) => ({
      ...current,
      [section]: current[section].filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  async function saveResume(event) {
    event.preventDefault()
    setSaveError('')
    setNotice('')
    setIsSaving(true)
    try {
      const result = await apiRequest('/api/resume', { method: 'PUT', body: resume })
      if (!result.resume) throw new Error('The server did not return the saved resume.')
      setResume({
        ...emptyResume,
        ...result.resume,
        contact: { ...emptyResume.contact, ...result.resume.contact },
      })
      setNotice(result.message || 'Resume saved.')
    } catch (error) {
      setSaveError(error.message || 'Unable to save your resume.')
    } finally {
      setIsSaving(false)
    }
  }

  async function analyzeResume(event) {
    event.preventDefault()
    setAnalysisError('')
    setAnalysisNotice('')
    setAnalysis(null)
    setIsAnalyzing(true)
    try {
      const result = await apiRequest('/api/resume/analyze', {
        method: 'POST',
        body: { resumeText, jobDescription },
      })
      if (!result.analysis) throw new Error('The server did not return analysis results.')
      setAnalysis(result.analysis)
    } catch (error) {
      setAnalysisError(error.message || 'Unable to analyze this text.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  function loadSavedResumeForAnalysis() {
    const text = [
      resume.contact.name,
      resume.contact.email,
      resume.contact.phone,
      resume.contact.location,
      'Education',
      ...resume.education.map((entry) => Object.values(entry).join(' ')),
      'Skills',
      resume.skills.join(', '),
      'Projects',
      ...resume.projects.map((entry) => Object.values(entry).join(' ')),
      'Experience',
      ...resume.experience.map((entry) => Object.values(entry).join(' ')),
      'Certifications',
      ...resume.certifications.map((entry) => Object.values(entry).join(' ')),
    ].filter(Boolean).join('\n')
    setResumeText(text)
    setAnalysisNotice(text ? 'Loaded the current builder text into the analyzer.' : 'No resume text to load yet.')
    setAnalysisError('')
  }

  function printResume() {
    const originalTitle = document.title
    document.title = resume.contact.name.trim() ? `${resume.contact.name.trim()} - Resume` : 'CareerPilot Resume'
    setShowPreview(true)
    window.setTimeout(() => {
      window.print()
      window.setTimeout(() => { document.title = originalTitle }, 1000)
    }, 100)
  }

  const completedSections = [
    Boolean(resume.contact.name && resume.contact.email),
    resume.education.some((entry) => entry.school || entry.degree),
    resume.skills.length > 0,
    resume.projects.some((entry) => entry.name || entry.description),
    resume.experience.some((entry) => entry.organization || entry.role || entry.description),
    resume.certifications.some((entry) => entry.name),
  ].filter(Boolean).length
  const completeness = Math.round((completedSections / 6) * 100)
  const updateSkills = (value) => setResume((current) => ({
    ...current,
    skills: value.split(',').map((skill) => skill.trim()).filter(Boolean).slice(0, 100),
  }))

  return (
    <WorkspaceLayout
      active="resume"
      eyebrow="TELL YOUR STORY CLEARLY"
      title="Resume builder"
      description="Build and save your resume details, preview the formatted document, or print it to PDF."
      footerNote="Your resume is saved to your authenticated CareerPilot account."
      actions={(
        <div className="wp-resume-actions">
          <button
            className="wp-outline-button"
            type="button"
            onClick={() => {
              setIsLoading(true)
              setRefreshAttempt((attempt) => attempt + 1)
            }}
            disabled={isLoading}
          >
            {isLoading ? 'Loading...' : 'Refresh'}
          </button>
          <button className="wp-outline-button" type="button" onClick={() => setShowPreview((show) => !show)}>
            {showPreview ? 'Edit sections' : 'Preview'}
          </button>
          <button className="cp-primary-button" type="button" onClick={printResume} disabled={isLoading || Boolean(loadError)}>
            Export PDF
          </button>
        </div>
      )}
    >
      <div className="wp-resume-layout">
        <div className="wp-resume-main">
          <PagePanel
            className="wp-resume-checklist"
            kicker="YOUR SAVED RESUME"
            title={showPreview ? 'Resume preview' : 'Edit resume sections'}
          >
            <div className="wp-resume-progress">
              <div className="cp-skill-heading"><span>Resume completeness</span><strong>{completeness}%</strong></div>
              <div className="cp-skill-track" role="progressbar" aria-label="Resume completeness" aria-valuenow={completeness} aria-valuemin="0" aria-valuemax="100">
                <span className="green" style={{ width: `${completeness}%` }} />
              </div>
            </div>
            {loadError && <div className="wp-empty-state wp-job-load-error" role="alert"><p>{loadError}</p></div>}
            {isLoading && <p className="wp-empty-state" role="status">Loading your saved resume...</p>}
            {showPreview ? (
              <article className="wp-resume-preview wp-resume-print" aria-label="Resume preview">
                <header>
                  <h2>{resume.contact.name || 'Your name'}</h2>
                  <p>{[resume.contact.email, resume.contact.phone, resume.contact.location, resume.contact.linkedin, resume.contact.portfolio].filter(Boolean).join(' · ') || 'Add your contact details in the editor.'}</p>
                </header>
                {resume.education.length > 0 && <section><h3>Education</h3>{resume.education.map((entry, index) => (
                  <div className="wp-resume-preview-entry" key={`education-preview-${index}`}>
                    <strong>{[entry.school, entry.degree].filter(Boolean).join(' · ')}</strong>
                    <small>{[entry.location, entry.startDate, entry.endDate].filter(Boolean).join(' · ')}</small>
                    {entry.details && <p>{entry.details}</p>}
                  </div>
                ))}</section>}
                {resume.skills.length > 0 && <section><h3>Skills</h3><p>{resume.skills.join(' · ')}</p></section>}
                {resume.projects.length > 0 && <section><h3>Projects</h3>{resume.projects.map((entry, index) => (
                  <div className="wp-resume-preview-entry" key={`project-preview-${index}`}>
                    <strong>{entry.name}</strong>
                    <small>{[entry.technologies, entry.link].filter(Boolean).join(' · ')}</small>
                    {entry.description && <p>{entry.description}</p>}
                  </div>
                ))}</section>}
                {resume.experience.length > 0 && <section><h3>Experience</h3>{resume.experience.map((entry, index) => (
                  <div className="wp-resume-preview-entry" key={`experience-preview-${index}`}>
                    <strong>{[entry.role, entry.organization].filter(Boolean).join(' · ')}</strong>
                    <small>{[entry.location, entry.startDate, entry.endDate].filter(Boolean).join(' · ')}</small>
                    {entry.description && <p>{entry.description}</p>}
                  </div>
                ))}</section>}
                {resume.certifications.length > 0 && <section><h3>Certifications</h3>{resume.certifications.map((entry, index) => (
                  <div className="wp-resume-preview-entry" key={`certification-preview-${index}`}>
                    <strong>{entry.name}</strong>
                    <small>{[entry.issuer, entry.date, entry.credentialUrl].filter(Boolean).join(' · ')}</small>
                  </div>
                ))}</section>}
                {completedSections === 0 && <p>Add resume details to populate this preview.</p>}
              </article>
            ) : (
              <form className="wp-resume-form" onSubmit={saveResume}>
                <fieldset className="wp-resume-editor-section">
                  <legend>Contact details</legend>
                  <div className="wp-resume-entry-grid">
                    {[
                      ['name', 'Full name', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'],
                      ['location', 'Location', 'text'], ['linkedin', 'LinkedIn URL', 'url'], ['portfolio', 'Portfolio URL', 'url'],
                    ].map(([field, label, type]) => (
                      <label className="wp-field" key={field}>
                        <span>{label}</span>
                        <input type={type} value={resume.contact[field]} onChange={(event) => updateContact(field, event.target.value)} maxLength={field === 'name' ? 100 : 2048} placeholder={type === 'url' ? 'https://' : ''} />
                      </label>
                    ))}
                  </div>
                </fieldset>
                <ResumeEntryEditor section="education" entries={resume.education} onChange={updateEntry} onAdd={addEntry} onRemove={removeEntry} />
                <fieldset className="wp-resume-editor-section">
                  <legend>Skills</legend>
                  <label className="wp-field">
                    <span>Skills (comma-separated)</span>
                    <textarea value={resume.skills.join(', ')} onChange={(event) => updateSkills(event.target.value)} maxLength={10000} rows={3} placeholder="Add only skills you can substantiate." />
                  </label>
                </fieldset>
                <ResumeEntryEditor section="projects" entries={resume.projects} onChange={updateEntry} onAdd={addEntry} onRemove={removeEntry} />
                <ResumeEntryEditor section="experience" entries={resume.experience} onChange={updateEntry} onAdd={addEntry} onRemove={removeEntry} />
                <ResumeEntryEditor section="certifications" entries={resume.certifications} onChange={updateEntry} onAdd={addEntry} onRemove={removeEntry} />
                {saveError && <p className="wp-job-form-error" role="alert">{saveError}</p>}
                {notice && <p className="wp-job-notice" role="status">{notice}</p>}
                <div className="wp-job-form-actions">
                  <button className="cp-primary-button" type="submit" disabled={isSaving || isLoading || Boolean(loadError)}>
                    {isSaving ? 'Saving...' : 'Save resume'}
                  </button>
                </div>
              </form>
            )}
          </PagePanel>
        </div>

        <aside className="wp-resume-aside">
          <PagePanel className="wp-resume-tip" kicker="A HELPFUL REMINDER" title="Lead with impact">
            <p>Describe your own contribution, tools, and outcome. Use metrics only when you can support them; never add impact you cannot substantiate.</p>
          </PagePanel>
          <PagePanel className="wp-resume-target" kicker="PDF EXPORT" title="Print-ready preview">
            <p>Use Export PDF to open your browser’s print dialog, then choose Save as PDF. No external PDF service is used.</p>
          </PagePanel>
        </aside>
      </div>
      <PagePanel className="wp-resume-analysis" kicker="JOB DESCRIPTION REVIEW" title="Resume text analysis">
        <p className="wp-data-note">Deterministic keyword and text checks only. This tool does not use an AI model or produce an ATS score.</p>
        <form className="wp-resume-analysis-form" onSubmit={analyzeResume}>
          <button className="wp-outline-button" type="button" onClick={loadSavedResumeForAnalysis}>Use builder text</button>
          <label className="wp-field">
            <span>Resume text *</span>
            <textarea value={resumeText} onChange={(event) => setResumeText(event.target.value)} maxLength={30000} rows={8} required placeholder="Paste your resume text here, or load your saved resume." />
            <small>{resumeText.length}/30000</small>
          </label>
          <label className="wp-field">
            <span>Job description *</span>
            <textarea value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} maxLength={30000} rows={8} required placeholder="Paste the job description to compare." />
            <small>{jobDescription.length}/30000</small>
          </label>
          {analysisNotice && <p className="wp-job-notice" role="status">{analysisNotice}</p>}
          {analysisError && <p className="wp-job-form-error" role="alert">{analysisError}</p>}
          <div className="wp-job-form-actions">
            <button className="cp-primary-button" type="submit" disabled={isAnalyzing}>
              {isAnalyzing ? 'Checking text...' : 'Analyze text'}
            </button>
          </div>
        </form>
        {analysis && (
          <div className="wp-resume-analysis-results" aria-live="polite">
            <h3>Deterministic checks</h3>
            <p>{analysis.method} {analysis.disclaimer}</p>
            <div className="wp-resume-keywords">
              <p><strong>Matched job terms ({analysis.keywordSummary.matchedCount}/{analysis.keywordSummary.jobDescriptionTerms}):</strong> {analysis.keywordSummary.matchedKeywords.join(', ') || 'None found'}</p>
              <p><strong>Terms not found in resume text:</strong> {analysis.keywordSummary.missingKeywords.join(', ') || 'None'}</p>
            </div>
            <div className="wp-resume-section-checks">
              {analysis.sectionChecks.map((check) => (
                <span className={check.found ? 'is-found' : ''} key={check.section}>
                  {check.section}: {check.found ? 'label found' : 'label not found'}
                </span>
              ))}
            </div>
            <h3>Suggestions to review</h3>
            {analysis.suggestions.length ? (
              <ul>{analysis.suggestions.map((suggestion, index) => <li key={`${suggestion.type}-${index}`}>{suggestion.text}</li>)}</ul>
            ) : <p>No rule-based suggestions from these checks. Review the resume manually for accuracy and relevance.</p>}
            <p className="wp-data-note">Missing terms are not qualifications you should claim. Add them only if they accurately describe your experience.</p>
          </div>
        )}
      </PagePanel>
    </WorkspaceLayout>
  )
}

function SkillsPage() {
  const categories = ['Technical', 'Data', 'Soft skills', 'Tools', 'Other']
  const proficiencies = ['Not specified', 'Beginner', 'Intermediate', 'Advanced']
  const [skills, setSkills] = useState([])
  const [form, setForm] = useState({ name: '', category: 'Technical', proficiency: 'Not specified' })
  const [editingName, setEditingName] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshAttempt, setRefreshAttempt] = useState(0)

  const loadSkills = useCallback(async (signal) => {
    try {
      const result = await apiRequest('/api/skills', { signal })
      if (!Array.isArray(result.skills)) throw new Error('The server returned invalid skills data.')
      setSkills(result.skills)
      setLoadError('')
    } catch (error) {
      if (error.name !== 'AbortError') setLoadError(error.message || 'Unable to load your skills.')
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    Promise.resolve().then(() => loadSkills(controller.signal))
    return () => controller.abort()
  }, [loadSkills, refreshAttempt])

  function resetForm() {
    setForm({ name: '', category: 'Technical', proficiency: 'Not specified' })
    setEditingName('')
  }

  async function saveSkill(event) {
    event.preventDefault()
    setActionError('')
    setNotice('')
    const name = form.name.trim()
    if (!name) {
      setActionError('Enter a skill name.')
      return
    }
    const duplicate = skills.some((skill) => (
      skill.name.toLowerCase() === name.toLowerCase()
      && skill.name.toLowerCase() !== editingName.toLowerCase()
    ))
    if (duplicate) {
      setActionError('That skill is already in your list.')
      return
    }
    const nextSkills = editingName
      ? skills.map((skill) => skill.name === editingName ? { ...form, name } : skill)
      : [...skills, { ...form, name }]
    setIsSaving(true)
    try {
      const result = await apiRequest('/api/skills', { method: 'PUT', body: { skills: nextSkills } })
      setSkills(result.skills)
      setNotice(result.message || 'Skills saved.')
      resetForm()
    } catch (error) {
      setActionError(error.message || 'Unable to save your skills.')
    } finally {
      setIsSaving(false)
    }
  }

  function editSkill(skill) {
    setEditingName(skill.name)
    setForm({ name: skill.name, category: skill.category, proficiency: skill.proficiency })
    setActionError('')
    setNotice('')
  }

  async function removeSkill(skill) {
    if (!window.confirm(`Remove ${skill.name} from your saved skills?`)) return
    setActionError('')
    setNotice('')
    setIsSaving(true)
    try {
      const result = await apiRequest('/api/skills', {
        method: 'PUT',
        body: { skills: skills.filter((item) => item.name !== skill.name) },
      })
      setSkills(result.skills)
      setNotice(`${skill.name} removed.`)
      if (editingName === skill.name) resetForm()
    } catch (error) {
      setActionError(error.message || 'Unable to remove this skill.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <WorkspaceLayout
      active="skills"
      eyebrow="YOUR SAVED SKILLS"
      title="Skills"
      description="Record your skills and self-assessed proficiency. These details are saved to your account."
      footerNote="Skill proficiency is self-reported and is not independently assessed."
    >
      <div className="wp-skills-summary">
        <div>
          <span className="cp-section-kicker">SKILLS IN YOUR ACCOUNT</span>
          <h2>{isLoading ? 'Loading…' : `${skills.length} saved skill${skills.length === 1 ? '' : 's'}`}</h2>
          <p>Refresh or sign in again to load your latest saved skills.</p>
        </div>
        <button
          className="wp-outline-button"
          type="button"
          onClick={() => {
            setIsLoading(true)
            setRefreshAttempt((attempt) => attempt + 1)
          }}
          disabled={isLoading}
        >
          {isLoading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      <div className="wp-skill-match-grid">
        <PagePanel className="wp-skill-breakdown" kicker="YOUR SKILLS" title="Saved skills">
          {loadError && <div className="wp-empty-state wp-job-load-error" role="alert"><p>{loadError}</p></div>}
          {isLoading && <p className="wp-empty-state" role="status">Loading your saved skills...</p>}
          {!isLoading && !loadError && skills.length === 0 && (
            <p className="wp-empty-state">No skills saved yet. Add your first skill using the form.</p>
          )}
          {!isLoading && !loadError && skills.map((skill) => (
            <article className="wp-skill-row" key={skill.name}>
              <div>
                <strong>{skill.name}</strong>
                <small>{skill.category} · {skill.proficiency}</small>
              </div>
              <div className="wp-dsa-row-actions">
                <button className="wp-outline-button" type="button" onClick={() => editSkill(skill)} disabled={isSaving}>Edit</button>
                <button className="wp-outline-button wp-delete-button" type="button" onClick={() => removeSkill(skill)} disabled={isSaving}>Remove</button>
              </div>
            </article>
          ))}
        </PagePanel>
        <PagePanel className="wp-match-next" kicker={editingName ? 'UPDATE SKILL' : 'ADD A SKILL'} title={editingName ? 'Edit skill details' : 'Build your skills list'}>
          <form className="wp-inline-skill-form" onSubmit={saveSkill}>
            <label className="wp-job-field">
              <span>Skill name *</span>
              <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} maxLength={100} required />
            </label>
            <label className="wp-job-field">
              <span>Category</span>
              <select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label className="wp-job-field">
              <span>Self-reported proficiency</span>
              <select value={form.proficiency} onChange={(event) => setForm((current) => ({ ...current, proficiency: event.target.value }))}>
                {proficiencies.map((level) => <option key={level}>{level}</option>)}
              </select>
            </label>
            {actionError && <p className="wp-job-form-error" role="alert">{actionError}</p>}
            {notice && <p className="wp-job-notice" role="status">{notice}</p>}
            <div className="wp-job-form-actions">
              {editingName && <button className="wp-outline-button" type="button" onClick={resetForm} disabled={isSaving}>Cancel</button>}
              <button className="cp-primary-button" type="submit" disabled={isSaving}>
                {isSaving ? 'Saving...' : editingName ? 'Update skill' : 'Add skill'}
              </button>
            </div>
          </form>
        </PagePanel>
      </div>

      <p className="wp-data-note">Proficiency is your own description; CareerPilot does not test or verify these skills.</p>
    </WorkspaceLayout>
  )
}

function ProfilePage() {
  const [profile, setProfile] = useState(emptyProfile)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [refreshAttempt, setRefreshAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    Promise.resolve().then(async () => {
      try {
        const result = await apiRequest('/api/users/me', { signal: controller.signal })
        if (!result.user) throw new Error('The server did not return profile data.')
        setProfile({
          ...emptyProfile,
          ...result.user,
          graduationYear: result.user.graduationYear ? String(result.user.graduationYear) : '',
          portfolioUrl: result.user.portfolioUrl || '',
          careerInterests: result.user.careerInterests || [],
        })
        setLoadError('')
      } catch (error) {
        if (error.name !== 'AbortError') setLoadError(error.message || 'Unable to load your profile.')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    })
    return () => controller.abort()
  }, [refreshAttempt])

  function updateField(event) {
    setNotice('')
    setActionError('')
    setProfile((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setNotice('')
    setActionError('')
    const graduationYear = profile.graduationYear ? Number(profile.graduationYear) : null
    if (profile.graduationYear && (!Number.isInteger(graduationYear) || graduationYear < 2000 || graduationYear > 2100)) {
      setActionError('Enter a valid graduation year between 2000 and 2100.')
      return
    }
    setIsSaving(true)
    try {
      const result = await apiRequest('/api/users/me', {
        method: 'PUT',
        body: {
          name: profile.name,
          university: profile.university,
          degree: profile.degree,
          graduationYear,
          targetRole: profile.targetRole,
          preferredLocation: profile.preferredLocation,
          portfolioUrl: profile.portfolioUrl,
          careerInterests: profile.careerInterests,
        },
      })
      setProfile((current) => ({
        ...current,
        ...result.user,
        graduationYear: result.user.graduationYear ? String(result.user.graduationYear) : '',
      }))
      setNotice(result.message || 'Profile saved.')
    } catch (error) {
      setActionError(error.message || 'Unable to update your profile.')
    } finally {
      setIsSaving(false)
    }
  }

  const profileFields = [
    profile.name,
    profile.university && profile.degree,
    profile.graduationYear,
    profile.targetRole,
    profile.preferredLocation,
  ]
  const completion = Math.round((profileFields.filter(Boolean).length / profileFields.length) * 100)
  const initials = profile.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  return (
    <WorkspaceLayout
      active="profile"
      eyebrow="YOUR PLACEMENT SNAPSHOT"
      title="My profile"
      description="Update the profile information saved to your account."
      footerNote="Profile data is private to your authenticated account."
      actions={(
        <button
          className="wp-outline-button"
          type="button"
          onClick={() => {
            setIsLoading(true)
            setRefreshAttempt((attempt) => attempt + 1)
          }}
          disabled={isLoading}
        >
          {isLoading ? 'Loading...' : 'Refresh'}
        </button>
      )}
    >
      <div className="wp-profile-layout">
        <form className="cp-panel wp-profile-form" onSubmit={handleSubmit}>
          <div className="cp-panel-heading">
            <div><span className="cp-section-kicker">STUDENT DETAILS</span><h2>About you</h2></div>
            <span className="wp-profile-complete">{isLoading ? '—' : `${completion}% complete`}</span>
          </div>
          {loadError && <div className="wp-empty-state wp-job-load-error" role="alert"><p>{loadError}</p></div>}
          {isLoading && <p className="wp-empty-state" role="status">Loading your profile...</p>}
          <div className="wp-form-grid">
            <label className="wp-field"><span>Full name *</span><input name="name" value={profile.name} onChange={updateField} maxLength={100} required disabled={isLoading || Boolean(loadError)} /></label>
            <label className="wp-field"><span>Account email</span><input type="email" value={profile.email} readOnly /></label>
            <label className="wp-field"><span>University</span><input name="university" value={profile.university} onChange={updateField} maxLength={150} disabled={isLoading || Boolean(loadError)} /></label>
            <label className="wp-field"><span>Degree</span><input name="degree" value={profile.degree} onChange={updateField} maxLength={150} disabled={isLoading || Boolean(loadError)} /></label>
            <label className="wp-field"><span>Expected graduation</span><input name="graduationYear" type="number" min="2000" max="2100" value={profile.graduationYear} onChange={updateField} disabled={isLoading || Boolean(loadError)} /></label>
            <label className="wp-field"><span>Target role</span><input name="targetRole" value={profile.targetRole} onChange={updateField} maxLength={150} disabled={isLoading || Boolean(loadError)} /></label>
            <label className="wp-field"><span>Preferred location</span><input name="preferredLocation" value={profile.preferredLocation} onChange={updateField} maxLength={150} disabled={isLoading || Boolean(loadError)} /></label>
            <label className="wp-field"><span>Portfolio URL <small>Optional</small></span><input name="portfolioUrl" type="url" placeholder="https://" value={profile.portfolioUrl} onChange={updateField} maxLength={2048} disabled={isLoading || Boolean(loadError)} /></label>
            <label className="wp-field"><span>Career interests <small>Comma-separated</small></span><input value={profile.careerInterests.join(', ')} onChange={(event) => setProfile((current) => ({ ...current, careerInterests: event.target.value.split(',').map((interest) => interest.trim()).filter(Boolean) }))} maxLength={1000} disabled={isLoading || Boolean(loadError)} /></label>
          </div>
          <div className="wp-form-footer">
            <div>
              {notice && <p className="wp-form-notice" role="status">{notice}</p>}
              {actionError && <p className="wp-job-form-error" role="alert">{actionError}</p>}
              {!notice && !actionError && <p className="wp-form-hint">Your changes are saved to your CareerPilot account.</p>}
            </div>
            <button className="cp-primary-button" type="submit" disabled={isSaving || isLoading || Boolean(loadError)}>
              {isSaving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>

        <aside className="wp-profile-aside">
          <PagePanel className="wp-profile-card">
            <span className="cp-user-avatar cp-user-avatar-large">{initials || '?'}</span>
            <span className="cp-section-kicker">PLACEMENT PROFILE</span>
            <h2>{profile.name || 'Your name'}</h2>
            <p>{profile.degree || 'Add your degree'}</p>
            <p>{profile.university || 'Add your university'}{profile.graduationYear ? ` · Class of ${profile.graduationYear}` : ''}</p>
            <div className="wp-profile-tags">
              {profile.targetRole && <span>{profile.targetRole}</span>}
              {profile.preferredLocation && <span>{profile.preferredLocation}</span>}
            </div>
          </PagePanel>
          <PagePanel className="wp-profile-tip" kicker="YOUR NEXT STEP" title="Add your portfolio">
            <p>A portfolio link can make your projects easier to find. Add one if you have it ready.</p>
            <a className="wp-inline-link" href="/resume">Visit resume builder <Icon name="arrow" /></a>
          </PagePanel>
        </aside>
      </div>
      <p className="wp-data-note wp-profile-disclaimer">Your account email cannot be changed from this form.</p>
    </WorkspaceLayout>
  )
}

export { JobsPage, DsaPage, ResumePage, SkillsPage, ProfilePage }
