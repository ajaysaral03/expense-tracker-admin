import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()
const API_BASE_URL = (configuredApiBaseUrl || (import.meta.env.DEV ? 'http://localhost:5001' : '')).replace(/\/$/, '')
const TOKEN_KEY = 'expense-tracker-admin-token'
const adminPages = [
  { name: 'Overview', icon: 'grid' },
  { name: 'Users', icon: 'users' },
  { name: 'Transactions', icon: 'receipt' },
  { name: 'Payments', icon: 'receipt' },
  { name: 'Finance', icon: 'database' },
  { name: 'Database', icon: 'database' },
]
const financeModules = [
  { key: 'categoryBudgets', label: 'Category budgets' },
  { key: 'goals', label: 'Savings goals' },
  { key: 'accounts', label: 'Accounts' },
  { key: 'bills', label: 'Bills' },
  { key: 'notificationPreferences', label: 'Notifications' },
]
const methodRoutes = [
  { method: 'GET / POST / PATCH / DELETE', path: '/api/admin/users', description: 'Create, view, edit and remove user accounts' },
  { method: 'PATCH', path: '/api/admin/users/:id/access', description: 'Set a user account to active or pending' },
  { method: 'POST', path: '/api/subscription/trial', description: 'Start a one-time 7-day free trial' },
  { method: 'GET', path: '/api/admin/users/:id/activity', description: 'View one user’s transaction and finance activity' },
  { method: 'GET / POST / PATCH / DELETE', path: '/api/admin/transactions', description: 'Manage income and expense entries' },
  { method: 'GET / POST / PATCH / DELETE', path: '/api/admin/finance/:module', description: 'Manage budgets, goals, accounts and bills' },
  { method: 'GET / PATCH', path: '/api/admin/users/:id/notification-preferences', description: 'Manage per-user notification preferences' },
  { method: 'GET', path: '/api/admin/subscription-requests', description: 'List UPI and Google Play payment requests' },
  { method: 'PATCH', path: '/api/admin/subscription-requests/:id', description: 'Approve or reject a payment request' },
  { method: 'GET', path: '/api/admin/tables/:tableName/rows', description: 'Browse safe, read-only MySQL table records' },
]

async function requestApi(path, { token, method = 'GET', body } = {}) {
  if (!API_BASE_URL) {
    throw new Error('Backend API URL is not configured for this deployment.')
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(payload?.message || `Request failed (${response.status}).`)
    error.status = response.status
    throw error
  }
  return payload
}

function formatMoney(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatMonth(value) {
  const [year, month] = String(value || '').split('-').map(Number)
  return year && month ? new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : String(value || '—')
}

function initials(value) {
  return String(value || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')
}

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
    receipt: <><path d="M4 3h16v18l-3-2-3 2-3-2-3 2-4-2V3Z" /><path d="M8 8h8M8 12h8M8 16h4" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    database: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
    trend: <><path d="M3 17 9 11l4 4 8-9" /><path d="M15 6h6v6" /></>,
    down: <><path d="M12 5v14M19 12l-7 7-7-7" /></>,
    up: <><path d="M12 19V5M5 12l7-7 7 7" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    edit: <><path d="m16 4 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" /></>,
    eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function AdminApp() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) || '')
  const [activePage, setActivePage] = useState('Overview')
  const [mobile, setMobile] = useState('')
  const [otp, setOtp] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [developmentOtp, setDevelopmentOtp] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const [pageLoading, setPageLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [apiOnline, setApiOnline] = useState(false)
  const [overview, setOverview] = useState(null)
  const [dashboardUsers, setDashboardUsers] = useState({ users: [], total: 0 })
  const [dashboardOffset, setDashboardOffset] = useState(0)
  const [dashboardUsersLoading, setDashboardUsersLoading] = useState(true)
  const [usersData, setUsersData] = useState({ users: [], total: 0 })
  const [userActivity, setUserActivity] = useState(null)
  const [transactionsData, setTransactionsData] = useState({ transactions: [], total: 0 })
  const [paymentRequestsData, setPaymentRequestsData] = useState({ paymentRequests: [], total: 0 })
  const [paymentRequestStatus, setPaymentRequestStatus] = useState('pending')
  const [paymentRequestOffset, setPaymentRequestOffset] = useState(0)
  const [tables, setTables] = useState([])
  const [selectedTable, setSelectedTable] = useState('')
  const [databaseRows, setDatabaseRows] = useState({ columns: [], rows: [], total: 0, searchable: false })
  const [databaseSearch, setDatabaseSearch] = useState('')
  const [databaseOffset, setDatabaseOffset] = useState(0)
  const [databaseRowsLoading, setDatabaseRowsLoading] = useState(false)
  const [financeUsers, setFinanceUsers] = useState([])
  const [financeUserId, setFinanceUserId] = useState('')
  const [financeModule, setFinanceModule] = useState('categoryBudgets')
  const [financeRecords, setFinanceRecords] = useState([])
  const [notificationPreferences, setNotificationPreferences] = useState({ budgetAlerts: true, billAlerts: true })
  const [userSearch, setUserSearch] = useState('')
  const [userOffset, setUserOffset] = useState(0)
  const [transactionSearch, setTransactionSearch] = useState('')
  const [transactionType, setTransactionType] = useState('')
  const [transactionOffset, setTransactionOffset] = useState(0)
  const [financeUserSearch, setFinanceUserSearch] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [dialog, setDialog] = useState(null)
  const [mutationLoading, setMutationLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const currentUser = useMemo(() => {
    try {
      const payload = token.split('.')[1]
      return payload ? JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) : null
    } catch {
      return null
    }
  }, [token])

  const signOut = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY)
    setToken('')
    setOverview(null)
    setDashboardUsers({ users: [], total: 0 })
    setDashboardOffset(0)
    setDashboardUsersLoading(false)
    setUsersData({ users: [], total: 0 })
    setUserActivity(null)
    setTransactionsData({ transactions: [], total: 0 })
    setPaymentRequestsData({ paymentRequests: [], total: 0 })
    setTables([])
    setSelectedTable('')
    setDatabaseRows({ columns: [], rows: [], total: 0, searchable: false })
    setFinanceUsers([])
    setFinanceRecords([])
    setFinanceUserId('')
    setApiOnline(false)
    setActivePage('Overview')
  }, [])

  const handleAuthFailure = useCallback((error) => {
    if (error.status === 401) {
      signOut()
      setErrorMessage('Your session expired. Sign in again.')
      return true
    }
    if (error.status === 403 || error.status === 503) {
      signOut()
      setErrorMessage(error.message)
      return true
    }
    return false
  }, [signOut])

  const loadOverview = useCallback(async (accessToken) => {
    try {
      const [data, health] = await Promise.all([
        requestApi('/api/admin/overview', { token: accessToken }),
        requestApi('/api/health'),
      ])
      setOverview(data.overview)
      setApiOnline(health.mysql === 'connected')
      setErrorMessage('')
    } catch (error) {
      if (!handleAuthFailure(error)) setErrorMessage(error.message)
    } finally {
      setPageLoading(false)
    }
  }, [handleAuthFailure])

  useEffect(() => {
    if (!token) return
    sessionStorage.setItem(TOKEN_KEY, token)
    Promise.resolve().then(() => loadOverview(token))
  }, [token, loadOverview])

  useEffect(() => {
    if (!token) return
    let active = true
    requestApi('/api/admin/tables', { token })
      .then((data) => {
        if (!active) return
        setTables(data.tables)
        setSelectedTable((current) => data.tables.some((table) => table.name === current && table.canBrowse)
          ? current
          : data.tables.find((table) => table.canBrowse)?.name || '')
      })
      .catch((error) => {
        if (active && !handleAuthFailure(error)) setErrorMessage(error.message)
      })
    return () => { active = false }
  }, [token, refreshVersion, handleAuthFailure])

  useEffect(() => {
    if (!token || activePage !== 'Overview') return
    let active = true
    requestApi(`/api/admin/users?limit=10&offset=${dashboardOffset}`, { token })
      .then((data) => {
        if (active) setDashboardUsers(data)
      })
      .catch((error) => {
        if (active && !handleAuthFailure(error)) setErrorMessage(error.message)
      })
      .finally(() => {
        if (active) setDashboardUsersLoading(false)
      })
    return () => { active = false }
  }, [token, activePage, dashboardOffset, refreshVersion, handleAuthFailure])

  useEffect(() => {
    if (!token || activePage === 'Overview' || activePage === 'Database') return
    let active = true
    const loadPage = async () => {
      setPageLoading(true)
      setErrorMessage('')
      try {
        if (activePage === 'Users') {
          const params = new URLSearchParams({ limit: '50', offset: String(userOffset) })
          if (userSearch.trim()) params.set('search', userSearch.trim())
          const data = await requestApi(`/api/admin/users?${params}`, { token })
          if (active) setUsersData(data)
        } else if (activePage === 'Transactions') {
          const params = new URLSearchParams({ limit: '50', offset: String(transactionOffset) })
          if (transactionSearch.trim()) params.set('search', transactionSearch.trim())
          if (transactionType) params.set('type', transactionType)
          const data = await requestApi(`/api/admin/transactions?${params}`, { token })
          if (active) setTransactionsData(data)
        } else if (activePage === 'Payments') {
          const params = new URLSearchParams({ limit: '50', offset: String(paymentRequestOffset), status: paymentRequestStatus })
          const data = await requestApi(`/api/admin/subscription-requests?${params}`, { token })
          if (active) setPaymentRequestsData(data)
        } else if (activePage === 'Finance' && financeUserId) {
          if (financeModule === 'notificationPreferences') {
            const data = await requestApi(`/api/admin/users/${financeUserId}/notification-preferences`, { token })
            if (active) setNotificationPreferences(data.notificationPreferences)
          } else {
            const params = new URLSearchParams({ userId: financeUserId })
            const data = await requestApi(`/api/admin/finance/${financeModule}?${params}`, { token })
            if (active) setFinanceRecords(data.records)
          }
        }
      } catch (error) {
        if (active && !handleAuthFailure(error)) setErrorMessage(error.message)
      } finally {
        if (active) setPageLoading(false)
      }
    }
    loadPage()
    return () => { active = false }
  }, [activePage, token, userSearch, userOffset, transactionSearch, transactionType, transactionOffset, paymentRequestStatus, paymentRequestOffset, refreshVersion, financeModule, financeUserId, handleAuthFailure])

  useEffect(() => {
    if (!token || activePage !== 'Database' || !selectedTable) return
    let active = true
    const params = new URLSearchParams({ limit: '25', offset: String(databaseOffset) })
    if (databaseSearch.trim()) params.set('search', databaseSearch.trim())
    requestApi(`/api/admin/tables/${encodeURIComponent(selectedTable)}/rows?${params}`, { token })
      .then((data) => {
        if (active) setDatabaseRows(data)
      })
      .catch((error) => {
        if (active && !handleAuthFailure(error)) setErrorMessage(error.message)
      })
      .finally(() => {
        if (active) setDatabaseRowsLoading(false)
      })
    return () => { active = false }
  }, [activePage, token, selectedTable, databaseOffset, databaseSearch, refreshVersion, handleAuthFailure])

  useEffect(() => {
    if (!token || !['Finance', 'Transactions'].includes(activePage)) return
    let active = true
    const params = new URLSearchParams({ limit: '100', offset: '0' })
    if (financeUserSearch.trim()) params.set('search', financeUserSearch.trim())
    requestApi(`/api/admin/users?${params}`, { token })
      .then((data) => {
        if (!active) return
        setFinanceUsers(data.users)
        setFinanceUserId((current) => data.users.some((user) => String(user.id) === String(current))
          ? current
          : String(data.users[0]?.id || ''))
      })
      .catch((error) => {
        if (active && !handleAuthFailure(error)) setErrorMessage(error.message)
      })
    return () => { active = false }
  }, [activePage, token, refreshVersion, financeUserSearch, handleAuthFailure])

  async function sendOtp(event) {
    event.preventDefault()
    const normalizedMobile = mobile.replace(/\D/g, '')
    if (!/^[6-9]\d{9}$/.test(normalizedMobile)) {
      setErrorMessage('Enter a valid 10-digit Indian mobile number.')
      return
    }
    try {
      setLoginLoading(true)
      setErrorMessage('')
      const data = await requestApi('/api/auth/otp/send', {
        method: 'POST',
        body: { mobile: normalizedMobile },
      })
      setMobile(normalizedMobile)
      setOtpSent(true)
      setDevelopmentOtp(data.otp || '')
    } catch (error) {
      setErrorMessage(error.status === 503
        ? 'OTP sign-in is unavailable right now. Please contact the administrator.'
        : error.message)
    } finally {
      setLoginLoading(false)
    }
  }

  async function verifyOtp(event) {
    event.preventDefault()
    if (!/^\d{4}$/.test(otp)) {
      setErrorMessage('Enter the 4-digit OTP.')
      return
    }
    try {
      setLoginLoading(true)
      setErrorMessage('')
      const data = await requestApi('/api/auth/otp/verify', {
        method: 'POST',
        body: { mobile, otp },
      })
      setDashboardUsersLoading(true)
      setToken(data.token)
      setDevelopmentOtp('')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setLoginLoading(false)
    }
  }

  function navigate(page) {
    setActivePage(page)
    setMobileMenuOpen(false)
    setSuccessMessage('')
    if (page === 'Overview') setDashboardUsersLoading(true)
    if (page === 'Database') {
      setPageLoading(false)
      setDatabaseRowsLoading(true)
      if (activePage === 'Database') setRefreshVersion((version) => version + 1)
    }
    if (page === 'Transactions') setFinanceUserSearch('')
  }

  function selectDatabaseTable(name) {
    if (name === selectedTable && activePage === 'Database') return
    setActivePage('Database')
    setMobileMenuOpen(false)
    setSuccessMessage('')
    setSelectedTable(name)
    setDatabaseSearch('')
    setDatabaseOffset(0)
    setDatabaseRows({ columns: [], rows: [], total: 0, searchable: false })
    setDatabaseRowsLoading(true)
  }

  function finishMutation(message) {
    setDialog(null)
    setMutationLoading(false)
    setSuccessMessage(message)
    setErrorMessage('')
    setUserOffset(0)
    setTransactionOffset(0)
    setPageLoading(true)
    setDashboardUsersLoading(true)
    setRefreshVersion((version) => version + 1)
    loadOverview(token)
  }

  async function saveUser(values, user) {
    try {
      setMutationLoading(true)
      const path = user ? `/api/admin/users/${user.id}` : '/api/admin/users'
      const data = await requestApi(path, { token, method: user ? 'PATCH' : 'POST', body: values })
      finishMutation(user ? 'User details saved.' : 'User account created.')
      return data
    } catch (error) {
      setMutationLoading(false)
      setErrorMessage(error.message)
    }
  }

  async function removeUser(user) {
    if (!window.confirm(`Delete ${user.name || user.mobile} and all of their app data? This cannot be undone.`)) return
    try {
      setMutationLoading(true)
      await requestApi(`/api/admin/users/${user.id}`, { token, method: 'DELETE' })
      if (String(user.id) === String(financeUserId)) setFinanceUserId('')
      finishMutation('User and related app data deleted.')
    } catch (error) {
      setMutationLoading(false)
      setErrorMessage(error.message)
    }
  }

  async function loadUserActivity(user, offset = 0, month = 'all') {
    setUserActivity({ user, activity: null, loading: true, error: '', offset, month })
    try {
      const params = new URLSearchParams({ limit: '10', offset: String(offset), month })
      const data = await requestApi(`/api/admin/users/${user.id}/activity?${params}`, { token })
      setUserActivity({ user, activity: data.activity, loading: false, error: '', offset, month })
    } catch (error) {
      if (handleAuthFailure(error)) {
        setUserActivity(null)
        return
      }
      setUserActivity({ user, activity: null, loading: false, error: error.message, offset, month })
    }
  }

  async function saveTransaction(values, transaction) {
    const body = transaction ? Object.fromEntries(Object.entries(values).filter(([key]) => key !== 'userId')) : values
    try {
      setMutationLoading(true)
      const path = transaction ? `/api/admin/transactions/${transaction.id}` : '/api/admin/transactions'
      await requestApi(path, { token, method: transaction ? 'PATCH' : 'POST', body })
      finishMutation(transaction ? 'Transaction updated.' : 'Transaction created.')
    } catch (error) {
      setMutationLoading(false)
      setErrorMessage(error.message)
    }
  }

  async function removeTransaction(transaction) {
    if (!window.confirm(`Delete "${transaction.title}"? This cannot be undone.`)) return
    try {
      setMutationLoading(true)
      await requestApi(`/api/admin/transactions/${transaction.id}`, { token, method: 'DELETE' })
      finishMutation('Transaction deleted.')
    } catch (error) {
      setMutationLoading(false)
      setErrorMessage(error.message)
    }
  }

  async function saveFinanceRecord(values, record) {
    try {
      setMutationLoading(true)
      const path = record
        ? `/api/admin/finance/${financeModule}/${financeUserId}/${encodeURIComponent(record.id)}`
        : `/api/admin/finance/${financeModule}`
      const body = { ...values, userId: Number(financeUserId) }
      await requestApi(path, { token, method: record ? 'PATCH' : 'POST', body })
      finishMutation(record ? 'Finance record updated.' : 'Finance record created.')
    } catch (error) {
      setMutationLoading(false)
      setErrorMessage(error.message)
    }
  }

  async function removeFinanceRecord(record) {
    if (!window.confirm(`Delete "${record.title || record.category || record.name || record.id}"? This cannot be undone.`)) return
    try {
      setMutationLoading(true)
      await requestApi(`/api/admin/finance/${financeModule}/${financeUserId}/${encodeURIComponent(record.id)}`, { token, method: 'DELETE' })
      finishMutation('Finance record deleted.')
    } catch (error) {
      setMutationLoading(false)
      setErrorMessage(error.message)
    }
  }

  async function reviewPaymentRequest(request, action) {
    const verb = action === 'approve' ? 'approve' : 'reject'
    if (!window.confirm(`${verb === 'approve' ? 'Approve' : 'Reject'} payment for ${request.name || request.mobile}?`)) return
    try {
      setMutationLoading(true)
      await requestApi(`/api/admin/subscription-requests/${request.id}`, {
        token,
        method: 'PATCH',
        body: { action },
      })
      finishMutation(action === 'approve' ? 'Payment approved and app access enabled.' : 'Payment request rejected.')
    } catch (error) {
      setMutationLoading(false)
      setErrorMessage(error.message)
    }
  }

  async function changeUserAccessStatus(user, accessStatus) {
    const action = accessStatus === 'active'
      ? 'enable lifetime access for'
      : 'set access to pending for'
    if (!window.confirm(`Confirm ${action} ${user.mobile}?`)) return
    try {
      setMutationLoading(true)
      await requestApi(`/api/admin/users/${user.id}/access`, {
        token,
        method: 'PATCH',
        body: { accessStatus },
      })
      finishMutation(
        accessStatus === 'active'
          ? `Lifetime access enabled for ${user.mobile}.`
          : `Access set to pending for ${user.mobile}.`,
      )
    } catch (error) {
      setMutationLoading(false)
      setErrorMessage(error.message)
    }
  }

  async function saveNotificationPreferences(values) {
    try {
      setMutationLoading(true)
      const data = await requestApi(`/api/admin/users/${financeUserId}/notification-preferences`, {
        token,
        method: 'PATCH',
        body: values,
      })
      setNotificationPreferences(data.notificationPreferences)
      finishMutation('Notification preferences saved.')
    } catch (error) {
      setMutationLoading(false)
      setErrorMessage(error.message)
      throw error
    }
  }

  if (!token) {
    return <LoginPanel
      mobile={mobile}
      setMobile={setMobile}
      otp={otp}
      setOtp={setOtp}
      setOtpSent={setOtpSent}
      otpSent={otpSent}
      developmentOtp={developmentOtp}
      loading={loginLoading}
      error={errorMessage}
      onSendOtp={sendOtp}
      onVerifyOtp={verifyOtp}
    />
  }

  const heading = {
    Overview: ['Admin overview', 'Live view and controls for your expense tracker.'],
    Transactions: ['Transactions', 'Create, edit and remove income or expense records.'],
    Payments: ['Payment requests', 'Verify UPI references or Google Play purchases before enabling account access.'],
    Users: ['Users', 'Create accounts, edit budgets and manage user data.'],
    Finance: ['Finance modules', 'Manage category budgets, goals, accounts, bills and alerts.'],
    Database: ['Database explorer', 'Understand and browse live app records in MySQL.'],
  }[activePage]

  return (
    <div className="admin-shell">
      {mobileMenuOpen && <button className="admin-backdrop" aria-label="Close menu" onClick={() => setMobileMenuOpen(false)} />}
      <aside className={`admin-sidebar ${mobileMenuOpen ? 'admin-sidebar-open' : ''}`}>
        <div className="admin-brand">
          <span className="admin-brand-mark"><Icon name="shield" size={20} /></span>
          <span>Expense<span>Admin</span><small>CONTROL PANEL</small></span>
        </div>
        <div className="admin-workspace">
          <span className="workspace-avatar">ET</span>
          <span><strong>Expense Tracker</strong><small>Admin workspace</small></span>
          <i className="status-light" />
        </div>
        <div className="admin-nav-label">APP MANAGEMENT</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {adminPages.map((item) => <Fragment key={item.name}>
            <button className={`admin-nav-item ${activePage === item.name ? 'admin-nav-active' : ''}`} onClick={() => navigate(item.name)}><Icon name={item.icon} size={18} /><span>{item.name}</span>{item.name === 'Database' && <small>{tables.length}</small>}</button>
            {item.name === 'Database' && tables.length > 0 && <div className="database-sidebar-list" aria-label="MySQL tables">
              {tables.map((table) => <button
                key={table.name}
                className={`database-sidebar-item ${activePage === 'Database' && selectedTable === table.name ? 'database-sidebar-item-active' : ''}`}
                disabled={!table.canBrowse}
                onClick={() => selectDatabaseTable(table.name)}
                title={table.purpose}
              >
                <span className="database-sidebar-dot" />
                <span>{table.name}</span>
                <small>{table.records}</small>
              </button>)}
            </div>}
          </Fragment>)}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="sidebar-db-status"><i /> <span>MySQL connected</span><small>expense_tracker</small></div>
          <div className="admin-profile">
            <span className="admin-avatar">{initials(currentUser?.mobile)}</span>
            <span className="admin-profile-info"><strong>Admin account</strong><small>{currentUser?.mobile || 'Verified mobile'}</small></span>
            <button className="admin-icon-button" aria-label="Sign out" onClick={signOut}><Icon name="logout" size={17} /></button>
          </div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <button className="admin-icon-button mobile-admin-menu" aria-label="Open menu" onClick={() => setMobileMenuOpen(true)}><Icon name="menu" /></button>
          <div className="admin-crumb"><span>Admin</span><b>/</b><strong>{activePage}</strong></div>
          <div className="admin-top-actions">
            <span className={`api-status ${apiOnline ? 'api-status-online' : ''}`}><i />{apiOnline ? 'API connected' : 'Checking API'}</span>
            <span className="top-divider" />
            <span className="admin-top-avatar">{initials(currentUser?.mobile)}</span>
          </div>
        </header>

        <div className="admin-content">
          <section className="admin-page-heading">
            <div><div className="admin-eyebrow"><span /> LIVE DATA · MYSQL</div><h1>{heading[0]}</h1><p>{heading[1]}</p></div>
            <button className="refresh-button" onClick={() => { if (activePage === 'Overview') { setPageLoading(true); setDashboardUsersLoading(true); loadOverview(token); setRefreshVersion((version) => version + 1) } else { if (activePage === 'Database') setDatabaseRowsLoading(true); else setPageLoading(true); setRefreshVersion((version) => version + 1) } }} disabled={pageLoading && activePage !== 'Database'}><Icon name="trend" size={15} /> Refresh data</button>
          </section>

          {successMessage && <div className="admin-success" role="status"><span>{successMessage}</span><button aria-label="Dismiss" onClick={() => setSuccessMessage('')}><Icon name="close" size={14} /></button></div>}
          {errorMessage && <div className="admin-alert" role="alert"><Icon name="shield" size={16} /><span>{errorMessage}</span><button aria-label="Dismiss" onClick={() => setErrorMessage('')}><Icon name="close" size={14} /></button></div>}
          {pageLoading && <div className="loading-line"><span /></div>}

          {activePage === 'Overview' && <OverviewPage
            overview={overview}
            loading={pageLoading}
            onNavigate={navigate}
            accounts={dashboardUsers}
            accountsLoading={dashboardUsersLoading}
            accountOffset={dashboardOffset}
            onAccountPageChange={(offset) => {
              setDashboardUsersLoading(true)
              setDashboardOffset(offset)
            }}
            onViewAccount={loadUserActivity}
          />}
          {activePage === 'Users' && <UsersPage data={usersData} offset={userOffset} search={userSearch} setSearch={(value) => { setUserSearch(value); setUserOffset(0) }} onPageChange={setUserOffset} onCreate={() => setDialog({ type: 'user' })} onView={loadUserActivity} onEdit={(user) => setDialog({ type: 'user', record: user })} onDelete={removeUser} onChangeAccessStatus={changeUserAccessStatus} loading={mutationLoading} />}
          {activePage === 'Transactions' && <TransactionsPage data={transactionsData} offset={transactionOffset} search={transactionSearch} setSearch={(value) => { setTransactionSearch(value); setTransactionOffset(0) }} type={transactionType} setType={(value) => { setTransactionType(value); setTransactionOffset(0) }} onPageChange={setTransactionOffset} onCreate={() => setDialog({ type: 'transaction' })} onEdit={(transaction) => setDialog({ type: 'transaction', record: transaction })} onDelete={removeTransaction} users={financeUsers} />}
          {activePage === 'Payments' && <PaymentsPage
            data={paymentRequestsData}
            status={paymentRequestStatus}
            setStatus={(value) => { setPaymentRequestStatus(value); setPaymentRequestOffset(0) }}
            offset={paymentRequestOffset}
            onPageChange={setPaymentRequestOffset}
            onReview={reviewPaymentRequest}
            loading={mutationLoading}
          />}
          {activePage === 'Finance' && <FinancePage key={`${financeUserId}-${financeModule}-${notificationPreferences.budgetAlerts}-${notificationPreferences.billAlerts}`} users={financeUsers} userSearch={financeUserSearch} setUserSearch={setFinanceUserSearch} userId={financeUserId} setUserId={setFinanceUserId} module={financeModule} setModule={setFinanceModule} records={financeRecords} preferences={notificationPreferences} onCreate={() => setDialog({ type: 'finance', module: financeModule })} onEdit={(record) => setDialog({ type: 'finance', module: financeModule, record })} onDelete={removeFinanceRecord} onSavePreferences={saveNotificationPreferences} />}
          {activePage === 'Database' && <DatabasePage
            tables={tables}
            selectedTable={selectedTable}
            rowsData={databaseRows}
            loading={databaseRowsLoading}
            search={databaseSearch}
            offset={databaseOffset}
            onSelectTable={selectDatabaseTable}
            onSearch={(value) => {
              setDatabaseRowsLoading(true)
              setDatabaseSearch(value)
              setDatabaseOffset(0)
            }}
            onPageChange={(value) => {
              setDatabaseRowsLoading(true)
              setDatabaseOffset(value)
            }}
          />}
          <footer className="admin-footer"><span>Protected admin management</span><span>API: {API_BASE_URL || 'Not configured'}</span><span>Database: expense_tracker</span></footer>
        </div>
      </main>
      {dialog && <AdminRecordDialog key={`${dialog.type}-${dialog.record?.id || 'new'}`} dialog={dialog} users={financeUsers.length ? financeUsers : usersData.users} loading={mutationLoading} onClose={() => setDialog(null)} onSave={(values) => {
        if (dialog.type === 'user') return saveUser(values, dialog.record)
        if (dialog.type === 'transaction') return saveTransaction(values, dialog.record)
        return saveFinanceRecord(values, dialog.record)
      }} />}
      {userActivity && <UserActivityDialog
        activity={userActivity.activity}
        loading={userActivity.loading}
        error={userActivity.error}
        onPageChange={(offset) => loadUserActivity(userActivity.user, offset, userActivity.month)}
        onMonthChange={(month) => loadUserActivity(userActivity.user, 0, month)}
        onClose={() => setUserActivity(null)}
        onRetry={() => loadUserActivity(userActivity.user, userActivity.offset, userActivity.month)}
      />}
    </div>
  )
}

function LoginPanel({ mobile, setMobile, otp, setOtp, setOtpSent, otpSent, developmentOtp, loading, error, onSendOtp, onVerifyOtp }) {
  return <main className="login-screen">
    <div className="login-decoration decoration-one" /><div className="login-decoration decoration-two" />
    <section className="login-card">
      <div className="login-brand"><span className="admin-brand-mark"><Icon name="shield" size={20} /></span><span>Expense<span>Admin</span><small>SECURE CONTROL PANEL</small></span></div>
      <div className="login-icon"><Icon name="shield" size={24} /></div>
      <h1>Admin sign in</h1>
      <p>Verify your admin mobile number to view live app data.</p>
      {!otpSent ? <form onSubmit={onSendOtp}>
        <label htmlFor="admin-mobile">Mobile number</label>
        <div className="login-input"><span>+91</span><input id="admin-mobile" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={mobile} onChange={(event) => setMobile(event.target.value.replace(/\D/g, '').slice(-10))} placeholder="10-digit number" required /></div>
        <button className="login-submit" type="submit" disabled={loading}>{loading ? 'Sending OTP…' : 'Send verification code'}</button>
      </form> : <form onSubmit={onVerifyOtp}>
        <label htmlFor="admin-otp">4-digit OTP</label>
        <input className="otp-input" id="admin-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="••••" required />
        {developmentOtp && <div className="development-code">Local development OTP: <strong>{developmentOtp}</strong></div>}
        <button className="login-submit" type="submit" disabled={loading}>{loading ? 'Verifying…' : 'Verify and continue'}</button>
        <button className="resend-link" type="button" onClick={() => { setOtpSent(false); setOtp('') }}>Use a different number</button>
      </form>}
      {error && <div className="login-error" role="alert">{error}</div>}
      <div className="login-security"><Icon name="shield" size={15} /> Admin APIs require the mobile number configured on the backend.</div>
    </section>
  </main>
}

function OverviewPage({ overview, loading, onNavigate, accounts, accountsLoading, accountOffset, onAccountPageChange, onViewAccount }) {
  const monthly = overview?.monthly || []
  const maxAmount = Math.max(1, ...monthly.flatMap((item) => [item.income, item.expenses]))
  const cards = [
    { label: 'Registered users', value: overview?.users ?? 0, icon: 'users', color: 'green', note: `${overview?.activeUsers ?? 0} active this month` },
    { label: 'Transactions', value: overview?.transactions ?? 0, icon: 'receipt', color: 'blue', note: 'All accounts' },
    { label: 'Monthly income', value: formatMoney(overview?.income), icon: 'up', color: 'mint', note: overview?.month || 'Current month' },
    { label: 'Monthly expenses', value: formatMoney(overview?.expenses), icon: 'down', color: 'orange', note: overview?.month || 'Current month' },
  ]
  return <>
    <section className="admin-stat-grid">{cards.map((card) => <article className="admin-stat-card" key={card.label}><div className={`admin-stat-icon icon-${card.color}`}><Icon name={card.icon} size={18} /></div><span className="admin-stat-label">{card.label}</span><strong>{card.value}</strong><small>{card.note}</small></article>)}</section>
    <section className="admin-panel-grid">
      <article className="admin-panel chart-panel">
        <div className="admin-panel-heading"><div><h2>Income & expenses</h2><p>Last six months · live transactions</p></div><span className="period-chip">{overview?.month || '—'}</span></div>
        <div className="chart-key"><span><i className="key-income" /> Income</span><span><i className="key-expenses" /> Expenses</span></div>
        {monthly.length ? <div className="admin-chart">
          <div className="chart-y-axis"><span>{formatMoney(maxAmount)}</span><span>{formatMoney(maxAmount / 2)}</span><span>₹0</span></div>
          <div className="chart-columns">{monthly.map((month) => <div className="chart-month" key={month.month}><div className="chart-bar-pair"><i className="chart-income-bar" style={{ height: `${Math.max(3, (month.income / maxAmount) * 100)}%` }} title={`Income ${formatMoney(month.income)}`} /><i className="chart-expense-bar" style={{ height: `${Math.max(3, (month.expenses / maxAmount) * 100)}%` }} title={`Expenses ${formatMoney(month.expenses)}`} /></div><span>{month.label}</span></div>)}</div>
        </div> : <EmptyState loading={loading} title="No monthly records yet" detail="Income and expense totals will appear after transactions are saved to MySQL." />}
        <div className="chart-footer"><span><i className="key-income" /> Current income <strong>{formatMoney(overview?.income)}</strong></span><span><i className="key-expenses" /> Current expenses <strong>{formatMoney(overview?.expenses)}</strong></span><span className="chart-net">Net <strong>{formatMoney(overview?.net)}</strong></span></div>
      </article>
      <article className="admin-panel recent-panel">
        <div className="admin-panel-heading"><div><h2>Latest transactions</h2><p>Newest records across all users</p></div><button className="panel-link" onClick={() => onNavigate('Transactions')}>View all <Icon name="arrow" size={13} /></button></div>
        {overview?.recentTransactions?.length ? <div className="recent-list">{overview.recentTransactions.map((transaction) => <div className="recent-row" key={transaction.id}><span className={`transaction-type-icon ${transaction.type}`}><Icon name={transaction.type === 'income' ? 'up' : 'down'} size={15} /></span><span className="recent-info"><strong>{transaction.title}</strong><small>{transaction.userName || transaction.userMobile} · {transaction.category}</small></span><span className={`recent-amount ${transaction.type}`}>{transaction.type === 'income' ? '+' : '−'}{formatMoney(transaction.amount)}</span></div>)}</div> : <EmptyState loading={loading} title="No transactions yet" detail="New app transactions will show here." />}
        <div className="recent-bottom"><span>Net this month</span><strong>{formatMoney(overview?.net)}</strong></div>
      </article>
    </section>
    <section className="admin-panel quick-panel">
      <div className="admin-panel-heading"><div><h2>Admin shortcuts</h2><p>Browse live records in your expense_tracker database</p></div><span className="live-tag"><i /> LIVE</span></div>
      <div className="quick-links"><button onClick={() => onNavigate('Users')}><span className="quick-icon users"><Icon name="users" /></span><span><strong>Manage users</strong><small>{overview?.users ?? 0} registered accounts</small></span><Icon name="arrow" size={15} /></button><button onClick={() => onNavigate('Transactions')}><span className="quick-icon transactions"><Icon name="receipt" /></span><span><strong>View transactions</strong><small>{overview?.transactions ?? 0} saved records</small></span><Icon name="arrow" size={15} /></button><button onClick={() => onNavigate('Database')}><span className="quick-icon database"><Icon name="database" /></span><span><strong>Explore database</strong><small>Browse safe live table rows</small></span><Icon name="arrow" size={15} /></button></div>
    </section>
    <section className="admin-panel data-panel">
      <div className="admin-panel-heading">
        <div><h2>Account-wise totals <span className="result-count">{accounts.total}</span></h2><p>Current-month and all-time income, expenses and balances for each account.</p></div>
        <button className="panel-link" onClick={() => onNavigate('Users')}>All accounts <Icon name="arrow" size={13} /></button>
      </div>
      <div className="table-scroll">
        <table className="admin-table account-summary-table">
          <thead><tr><th>ACCOUNT</th><th>MONTH RECEIVED</th><th>MONTH SPENT</th><th>MONTH BALANCE</th><th>ALL-TIME RECEIVED</th><th>ALL-TIME SPENT</th><th>ALL-TIME BALANCE</th><th>ACTION</th></tr></thead>
          <tbody>{accounts.users.map((user) => (
            <tr key={user.id}>
              <td><span className="table-user"><i>{initials(user.name || user.mobile)}</i><span><strong>{user.name || 'No name set'}</strong><small>{user.mobile} · Account #{user.id}{user.hasPhoto ? ' · photo saved' : ''}</small></span></span></td>
              <td className="amount-cell income">{formatMoney(user.monthlyIncome)}</td>
              <td className="amount-cell expense">{formatMoney(user.monthlyExpenses)}</td>
              <td className={user.monthlyIncome - user.monthlyExpenses >= 0 ? 'amount-cell income' : 'amount-cell expense'}>{formatMoney(user.monthlyIncome - user.monthlyExpenses)}</td>
              <td className="amount-cell income">{formatMoney(user.totalIncome)}</td>
              <td className="amount-cell expense">{formatMoney(user.totalExpenses)}</td>
              <td className={user.totalIncome - user.totalExpenses >= 0 ? 'amount-cell income' : 'amount-cell expense'}>{formatMoney(user.totalIncome - user.totalExpenses)}</td>
              <td><button className="view-action" onClick={() => onViewAccount(user)}><Icon name="eye" size={14} /> Details</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {!accounts.users.length && <EmptyState loading={accountsLoading} title="No user accounts yet" detail="New registered accounts and their totals will appear here." />}
      <PageControls offset={accountOffset} count={accounts.users.length} total={accounts.total} pageSize={10} onChange={onAccountPageChange} />
    </section>
  </>
}

function UsersPage({ data, offset, search, setSearch, onPageChange, onCreate, onView, onEdit, onDelete, onChangeAccessStatus, loading }) {
  return <section className="admin-panel data-panel">
    <div className="admin-panel-heading"><div><h2>All users <span className="result-count">{data.total}</span></h2><p>New accounts can start one free 7-day trial. Change long-term access here.</p></div><div className="table-controls"><label className="admin-search"><Icon name="search" size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or mobile…" /></label><button className="primary-action" onClick={onCreate}><Icon name="plus" size={14} /> Add user</button></div></div>
    <div className="table-scroll"><table className="admin-table"><thead><tr><th>USER</th><th>MOBILE</th><th>APP ACCESS</th><th>MONTHLY BUDGET</th><th>TRANSACTIONS</th><th>JOINED</th><th>ACTIONS</th></tr></thead><tbody>{data.users.map((user) => <tr key={user.id}><td><span className="table-user"><i>{initials(user.name || user.mobile)}</i><span><strong>{user.name || 'No name set'}</strong><small>Account #{user.id}</small></span></span></td><td>{user.mobile}</td><td><span className={`type-pill ${user.accessStatus === 'active' ? 'income' : 'expense'}`}>{user.accessStatus === 'active' ? 'Active' : 'Pending'}</span>{user.trialActive && user.accessStatus !== 'active' ? <small className="trial-access-note">Free trial until {formatDate(user.trialExpiresAt)}</small> : null}</td><td>{formatMoney(user.monthlyBudget)}</td><td><span className="record-pill">{user.transactionCount}</span></td><td>{formatDate(user.createdAt)}</td><td><button className="view-action" onClick={() => onChangeAccessStatus(user, user.accessStatus === 'active' ? 'pending' : 'active')} disabled={loading}>{user.accessStatus === 'active' ? 'Set pending' : 'Set active'}</button><RowActions onView={() => onView(user)} onEdit={() => onEdit(user)} onDelete={() => onDelete(user)} /></td></tr>)}</tbody></table></div>
    {!data.users.length && <EmptyState title={search ? 'No matching users' : 'No users registered yet'} detail={search ? 'Try another mobile number or name.' : 'Users will appear after they verify their mobile number in the app.'} />}
    <PageControls offset={offset} count={data.users.length} total={data.total} onChange={onPageChange} />
  </section>
}

function TransactionsPage({ data, offset, search, setSearch, type, setType, onPageChange, onCreate, onEdit, onDelete, users }) {
  return <section className="admin-panel data-panel">
    <div className="admin-panel-heading"><div><h2>All transactions <span className="result-count">{data.total}</span></h2><p>Manage income and expenses across every user account.</p></div><div className="table-controls"><label className="admin-search"><Icon name="search" size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search records…" /></label><select value={type} onChange={(event) => setType(event.target.value)} aria-label="Filter transaction type"><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option></select><button className="primary-action" onClick={onCreate} disabled={!users.length}><Icon name="plus" size={14} /> Add</button></div></div>
    <div className="table-scroll"><table className="admin-table"><thead><tr><th>TRANSACTION</th><th>USER</th><th>CATEGORY</th><th>TYPE</th><th>DATE</th><th className="align-right">AMOUNT</th><th>ACTIONS</th></tr></thead><tbody>{data.transactions.map((transaction) => <tr key={transaction.id}><td><span className="transaction-title"><i className={`transaction-type-icon ${transaction.type}`}><Icon name={transaction.type === 'income' ? 'up' : 'down'} size={14} /></i><span><strong>{transaction.title}</strong><small>#{transaction.id}</small></span></span></td><td><span className="user-cell">{transaction.userName || 'No name'}<small>{transaction.userMobile}</small></span></td><td>{transaction.category}</td><td><span className={`type-pill ${transaction.type}`}>{transaction.type}</span></td><td>{formatDate(transaction.date)}</td><td className={`align-right amount-cell ${transaction.type}`}>{transaction.type === 'income' ? '+' : '−'}{formatMoney(transaction.amount)}</td><td><RowActions onEdit={() => onEdit(transaction)} onDelete={() => onDelete(transaction)} /></td></tr>)}</tbody></table></div>
    {!data.transactions.length && <EmptyState title={search || type ? 'No matching transactions' : 'No transactions saved yet'} detail={search || type ? 'Try changing your search or filter.' : 'Transactions will appear here after the app saves them through the API.'} />}
    <PageControls offset={offset} count={data.transactions.length} total={data.total} onChange={onPageChange} />
  </section>
}

function PaymentsPage({ data, status, setStatus, offset, onPageChange, onReview, loading }) {
  const filters = [
    { value: 'pending', label: 'Awaiting review' },
    { value: 'all', label: 'All requests' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
  ]
  return <section className="admin-panel data-panel">
    <div className="admin-panel-heading">
      <div><h2>Lifetime access payments <span className="result-count">{data.total}</span></h2><p>UPI UTRs need manual checking. Google Play orders are verified by the backend before review.</p></div>
      <div className="table-controls">
        <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter payment requests">
          {filters.map((filter) => <option key={filter.value} value={filter.value}>{filter.label}</option>)}
        </select>
      </div>
    </div>
    <div className="table-scroll">
      <table className="admin-table">
        <thead><tr><th>ACCOUNT</th><th>METHOD</th><th>REFERENCE</th><th>VERIFICATION</th><th>AMOUNT</th><th>REQUESTED</th><th>STATUS / ACTION</th></tr></thead>
        <tbody>{data.paymentRequests.map((request) => (
          <tr key={request.id}>
            <td><span className="user-cell">{request.name || 'No name set'}<small>{request.mobile} · Account #{request.userId}</small></span></td>
            <td>{request.method === 'upi' ? 'UPI' : 'Google Play'}</td>
            <td><span className="user-cell">{request.reference}<small>{request.productId}</small></span></td>
            <td><span className={`type-pill ${request.verificationStatus === 'verified' ? 'income' : 'expense'}`}>{request.verificationStatus === 'verified' ? 'Store verified' : 'Manual check'}</span></td>
            <td>{formatMoney(request.amount)}</td>
            <td>{formatDate(request.createdAt)}</td>
            <td>{request.status === 'pending' ? <div className="row-actions">
              <button className="view-action" onClick={() => onReview(request, 'approve')} disabled={loading}>Approve access</button>
              <button className="delete-action" onClick={() => onReview(request, 'reject')} disabled={loading}>Reject</button>
            </div> : <span className={`type-pill ${request.status === 'approved' ? 'income' : 'expense'}`}>{request.status}</span>}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
    {!data.paymentRequests.length && <EmptyState title={status === 'pending' ? 'No payments awaiting review' : 'No payment requests'} detail="New UPI or Google Play payment requests will appear here." />}
    <PageControls offset={offset} count={data.paymentRequests.length} total={data.total} onChange={onPageChange} />
  </section>
}

function PageControls({ offset, count, total, pageSize = 50, onChange }) {
  const first = total ? offset + 1 : 0
  const last = Math.min(offset + count, total)
  return <div className="table-footer page-controls"><span>Showing {first}–{last} of {total}</span><div><button onClick={() => onChange(Math.max(0, offset - pageSize))} disabled={offset === 0}>Previous</button><button onClick={() => onChange(offset + pageSize)} disabled={offset + count >= total}>Next</button></div></div>
}

function RowActions({ onView, onEdit, onDelete }) {
  return <div className="row-actions">{onView && <button className="view-action" onClick={onView} aria-label="View user activity"><Icon name="eye" size={14} /> Activity</button>}<button onClick={onEdit} aria-label="Edit record"><Icon name="edit" size={14} /> Edit</button><button className="delete-action" onClick={onDelete} aria-label="Delete record"><Icon name="trash" size={14} /> Delete</button></div>
}

function FinancePage({ users, userSearch, setUserSearch, userId, setUserId, module, setModule, records, preferences, onCreate, onEdit, onDelete, onSavePreferences }) {
  const [preferenceDraft, setPreferenceDraft] = useState(preferences)
  const selectedUser = users.find((user) => String(user.id) === String(userId))
  const selectedModule = financeModules.find((item) => item.key === module)
  return <section className="admin-panel data-panel finance-page">
    <div className="finance-toolbar">
      <label className="finance-search"><Icon name="search" size={14} /><input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Find user by name or mobile…" /></label>
      <label className="finance-select"><span>USER ACCOUNT</span><select value={userId} onChange={(event) => setUserId(event.target.value)}><option value="">Select a user</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name || 'No name'} · {user.mobile}</option>)}</select></label>
      <label className="finance-select"><span>MODULE</span><select value={module} onChange={(event) => setModule(event.target.value)}>{financeModules.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
      {selectedUser && <span className="finance-selected-user">Managing <strong>{selectedUser.name || selectedUser.mobile}</strong></span>}
    </div>
    <div className="finance-module-heading"><div><h2>{selectedModule?.label || 'Finance records'}</h2><p>Records belong to the selected app user and are saved directly to MySQL.</p></div>{module !== 'notificationPreferences' && <button className="primary-action" onClick={onCreate} disabled={!userId}><Icon name="plus" size={14} /> Add record</button>}</div>
    {!users.length && <EmptyState title="No users available" detail="Create or register an app user before managing finance records." />}
    {users.length > 0 && !userId && <EmptyState title="Choose a user account" detail="Select an account above to manage its finance data." />}
    {userId && module === 'notificationPreferences' && <div className="preference-editor">
      <label><span><strong>Budget alerts</strong><small>Notify the user when category budgets are reached.</small></span><input type="checkbox" checked={preferenceDraft.budgetAlerts} onChange={(event) => setPreferenceDraft((current) => ({ ...current, budgetAlerts: event.target.checked }))} /></label>
      <label><span><strong>Bill reminders</strong><small>Notify the user about upcoming bill due dates.</small></span><input type="checkbox" checked={preferenceDraft.billAlerts} onChange={(event) => setPreferenceDraft((current) => ({ ...current, billAlerts: event.target.checked }))} /></label>
      <button className="primary-action" onClick={() => onSavePreferences(preferenceDraft)}>Save preferences</button>
    </div>}
    {userId && module !== 'notificationPreferences' && <div className="table-scroll"><table className="admin-table"><thead><tr>{financeTableHeaders(module).map((header) => <th key={header}>{header}</th>)}<th>ACTIONS</th></tr></thead><tbody>{records.map((record) => <tr key={record.id}>{financeTableCells(module, record)}<td><RowActions onEdit={() => onEdit(record)} onDelete={() => onDelete(record)} /></td></tr>)}</tbody></table></div>}
    {userId && module !== 'notificationPreferences' && !records.length && <EmptyState title={`No ${selectedModule?.label.toLowerCase()} yet`} detail="Add a record to manage this user's finance data." />}
  </section>
}

function financeTableHeaders(module) {
  if (module === 'categoryBudgets') return ['CATEGORY', 'MONTHLY LIMIT']
  if (module === 'goals') return ['SAVINGS GOAL', 'SAVED', 'TARGET', 'PROGRESS']
  if (module === 'accounts') return ['ACCOUNT', 'TYPE', 'OWNER', 'BALANCE']
  return ['BILL', 'DUE DATE', 'AMOUNT', 'STATUS']
}

function financeTableCells(module, record) {
  if (module === 'categoryBudgets') return <><td>{record.category}</td><td>{formatMoney(record.amount)}</td></>
  if (module === 'goals') {
    const progress = record.target ? Math.min(100, Math.round((record.saved / record.target) * 100)) : 0
    return <><td>{record.title}</td><td>{formatMoney(record.saved)}</td><td>{formatMoney(record.target)}</td><td><span className="progress-cell"><span className="progress-track"><i style={{ width: `${progress}%` }} /></span>{progress}%</span></td></>
  }
  if (module === 'accounts') return <><td>{record.name}</td><td>{record.type}</td><td>{record.ownerName || '—'}</td><td>{formatMoney(record.balance)}</td></>
  return <><td>{record.title}</td><td>{formatDate(record.dueDate)}</td><td>{formatMoney(record.amount)}</td><td><span className={`type-pill ${record.paid ? 'income' : 'expense'}`}>{record.paid ? 'Paid' : 'Due'}</span></td></>
}

function AdminRecordDialog({ dialog, users, loading, onClose, onSave }) {
  const { type, record, module } = dialog
  const [values, setValues] = useState(() => dialogDefaults(dialog, users))
  const title = type === 'user'
    ? record ? 'Edit user account' : 'Create user account'
    : type === 'transaction'
      ? record ? 'Edit transaction' : 'Add transaction'
      : record ? `Edit ${financeModules.find((item) => item.key === module)?.label.toLowerCase()}` : `Add ${financeModules.find((item) => item.key === module)?.label.toLowerCase()}`
  function updateField(key, value) {
    setValues((current) => ({ ...current, [key]: value }))
  }
  function submit(event) {
    event.preventDefault()
    onSave(values)
  }
  const fields = dialogFields(dialog, users)
  return <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="admin-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <header><div><h2 id="dialog-title">{title}</h2><p>{record ? 'Update this record in the Expense Tracker database.' : 'This record will be saved directly to MySQL.'}</p></div><button className="admin-icon-button" onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button></header>
      <form onSubmit={submit}>
        {fields.map((field) => <label className={`dialog-field ${field.type === 'checkbox' ? 'dialog-checkbox' : ''}`} key={field.key}>
          <span>{field.label}{field.required && <i> *</i>}</span>
          {field.type === 'select' ? <select required={field.required} value={values[field.key] || ''} onChange={(event) => updateField(field.key, event.target.value)}>{field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
            : field.type === 'checkbox' ? <input type="checkbox" checked={Boolean(values[field.key])} onChange={(event) => updateField(field.key, event.target.checked)} />
              : field.type === 'textarea' ? <textarea required={field.required} maxLength={field.maxLength} value={values[field.key] ?? ''} onChange={(event) => updateField(field.key, event.target.value)} />
                : <input type={field.type || 'text'} required={field.required} min={field.min} max={field.max} step={field.step} maxLength={field.maxLength} inputMode={field.inputMode} value={values[field.key] ?? ''} onChange={(event) => updateField(field.key, field.key === 'mobile' ? event.target.value.replace(/\D/g, '').slice(0, 10) : event.target.value)} />}
        </label>)}
        {type === 'transaction' && record && <p className="dialog-note">Account: {record.userName || record.userMobile} · {record.userMobile}</p>}
        <footer><button type="button" className="secondary-action" onClick={onClose} disabled={loading}>Cancel</button><button type="submit" className="primary-action" disabled={loading || (type === 'transaction' && !users.length)}>{loading ? 'Saving…' : record ? 'Save changes' : 'Create record'}</button></footer>
      </form>
    </section>
  </div>
}

function UserActivityDialog({ activity, loading, error, onClose, onRetry, onPageChange, onMonthChange }) {
  const summary = activity?.summary
  const finance = activity?.finance
  const maximumCategoryAmount = Math.max(1, ...(activity?.topExpenseCategories || []).map((item) => item.amount))
  const transactionPage = activity?.transactionPage
  const financeRecords = activity?.financeRecords
  return <div className="dialog-overlay activity-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="admin-dialog activity-dialog" role="dialog" aria-modal="true" aria-labelledby="activity-dialog-title">
      <header>
        <div>
          <h2 id="activity-dialog-title">{activity?.user.name || 'User'} · account details</h2>
          <p>Per-account transaction totals and records saved by the app.</p>
        </div>
        <button className="admin-icon-button" onClick={onClose} aria-label="Close activity dialog"><Icon name="close" /></button>
      </header>
      {loading && !activity
        ? <EmptyState loading title="Loading user activity" detail="Reading this account's records from MySQL." />
        : error
          ? <div className="activity-error"><strong>Could not load user activity</strong><p>{error}</p><button className="primary-action" onClick={onRetry}>Try again</button></div>
          : activity && <>
            <div className="activity-dialog-content">
              <section className="activity-user-card">
                <span className="activity-user-avatar">{initials(activity.user.name || activity.user.mobile)}</span>
                <div className="activity-user-info">
                  <strong>{activity.user.name || 'Name not set'}</strong>
                  <span>{activity.user.mobile} · User #{activity.user.id}{activity.user.hasPhoto ? ' · Profile photo saved' : ''}</span>
                  <small>Joined {formatDate(activity.user.createdAt)}</small>
                </div>
                <div className="activity-budget"><small>Monthly budget</small><strong>{formatMoney(activity.user.monthlyBudget)}</strong></div>
              </section>
              <section className="activity-metric-grid">
                <article><span>ALL-TIME TRANSACTIONS</span><strong>{summary.transactionCount}</strong><small>All saved records</small></article>
                <article><span>ALL-TIME MONEY RECEIVED</span><strong>{formatMoney(summary.income)}</strong><small>Income since account started</small></article>
                <article><span>ALL-TIME MONEY SPENT</span><strong>{formatMoney(summary.expenses)}</strong><small>Expenses since account started</small></article>
                <article><span>ALL-TIME BALANCE</span><strong>{formatMoney(summary.net)}</strong><small>Received minus spent</small></article>
                <article><span>THIS MONTH RECEIVED</span><strong>{formatMoney(summary.currentMonth.income)}</strong><small>{formatMonth(summary.currentMonth.month)}</small></article>
                <article><span>THIS MONTH SPENT</span><strong>{formatMoney(summary.currentMonth.expenses)}</strong><small>{summary.currentMonth.transactionCount} transactions</small></article>
                <article><span>THIS MONTH BALANCE</span><strong>{formatMoney(summary.currentMonth.net)}</strong><small>Current-month income minus expenses</small></article>
              </section>
              <section className="activity-detail-card activity-monthly-card">
                <h3>Month-wise totals</h3>
                {activity.monthlyTotals.length
                  ? <div className="table-scroll"><table className="admin-table">
                    <thead><tr><th>MONTH</th><th>TRANSACTIONS</th><th>RECEIVED</th><th>SPENT</th><th>BALANCE</th></tr></thead>
                    <tbody>{activity.monthlyTotals.slice().reverse().map((item) => (
                      <tr key={item.month}>
                        <td>{formatMonth(item.month)}</td>
                        <td>{item.transactionCount}</td>
                        <td className="amount-cell income">{formatMoney(item.income)}</td>
                        <td className="amount-cell expense">{formatMoney(item.expenses)}</td>
                        <td className={item.net >= 0 ? 'amount-cell income' : 'amount-cell expense'}>{formatMoney(item.net)}</td>
                      </tr>
                    ))}</tbody>
                  </table></div>
                  : <p className="activity-empty">No monthly transactions recorded yet.</p>}
              </section>
              <section className="activity-finance-section">
                <h3>Finance setup and app records</h3>
                <div className="activity-module-grid">
                  <span><strong>{finance.categoryBudgets}</strong><small>Category budgets</small></span>
                  <span><strong>{finance.savingsGoals}</strong><small>Savings goals</small></span>
                  <span><strong>{finance.accounts}</strong><small>Accounts</small></span>
                  <span><strong>{finance.bills}</strong><small>Bills</small></span>
                  <span><strong>{finance.budgetAlerts ? 'On' : 'Off'}</strong><small>Budget alerts</small></span>
                  <span><strong>{finance.billAlerts ? 'On' : 'Off'}</strong><small>Bill alerts</small></span>
                </div>
              </section>
              <div className="activity-finance-record-grid">
                <section className="activity-detail-card">
                  <h3>Category budgets</h3>
                  {financeRecords.categoryBudgets.length
                    ? financeRecords.categoryBudgets.map((item) => <div className="activity-record-row" key={item.id}><span>{item.category}<small>{item.hasImage ? 'Image attached' : ''}</small></span><strong>{formatMoney(item.amount)}</strong></div>)
                    : <p className="activity-empty">No category budgets.</p>}
                </section>
                <section className="activity-detail-card">
                  <h3>Savings goals</h3>
                  {financeRecords.savingsGoals.length
                    ? financeRecords.savingsGoals.map((item) => <div className="activity-record-row" key={item.id}><span>{item.title}<small>{item.hasImage ? ' · image attached' : ''}</small></span><strong>{formatMoney(item.saved)} / {formatMoney(item.target)}</strong></div>)
                    : <p className="activity-empty">No savings goals.</p>}
                </section>
                <section className="activity-detail-card">
                  <h3>Accounts</h3>
                  {financeRecords.accounts.length
                    ? financeRecords.accounts.map((item) => <div className="activity-record-row" key={item.id}><span>{item.name}<small>{item.type}{item.ownerName ? ` · ${item.ownerName}` : ''}{item.hasImage ? ' · image attached' : ''}</small></span><strong>{formatMoney(item.balance)}</strong></div>)
                    : <p className="activity-empty">No finance accounts.</p>}
                </section>
                <section className="activity-detail-card">
                  <h3>Bills</h3>
                  {financeRecords.bills.length
                    ? financeRecords.bills.map((item) => <div className="activity-record-row" key={item.id}><span>{item.title}<small>{formatDate(item.dueDate)} · {item.paid ? 'Paid' : 'Due'}{item.hasImage ? ' · image attached' : ''}</small></span><strong>{formatMoney(item.amount)}</strong></div>)
                    : <p className="activity-empty">No bills.</p>}
                </section>
              </div>
              <div className="activity-detail-grid">
                <section className="activity-detail-card">
                  <div className="activity-transactions-heading">
                    <h3>Transactions</h3>
                    <select aria-label="Filter transactions by month" value={transactionPage.month} onChange={(event) => onMonthChange(event.target.value)}>
                      <option value="all">All months</option>
                      {activity.monthlyTotals.slice().reverse().map((item) => <option key={item.month} value={item.month}>{formatMonth(item.month)}</option>)}
                    </select>
                  </div>
                  {activity.recentTransactions.length
                    ? <div className="activity-transaction-list">{activity.recentTransactions.map((transaction) => (
                      <div className="activity-transaction-row" key={transaction.id}>
                        <span className={`transaction-type-icon ${transaction.type}`}><Icon name={transaction.type === 'income' ? 'up' : 'down'} size={13} /></span>
                        <span><strong>{transaction.title}</strong><small>{transaction.category} · {formatDate(transaction.date)}{transaction.description ? ` · ${transaction.description}` : ''}{transaction.hasReceipt ? ' · receipt attached' : ''}</small></span>
                        <b className={transaction.type}>{transaction.type === 'income' ? '+' : '−'}{formatMoney(transaction.amount)}</b>
                      </div>
                    ))}</div>
                    : <p className="activity-empty">No transactions recorded yet.</p>}
                  <PageControls
                    offset={transactionPage.offset}
                    count={activity.recentTransactions.length}
                    total={transactionPage.total}
                    pageSize={transactionPage.limit}
                    onChange={onPageChange}
                  />
                </section>
                <section className="activity-detail-card">
                  <h3>Top expense categories</h3>
                  {activity.topExpenseCategories.length
                    ? <div className="activity-category-list">{activity.topExpenseCategories.map((item) => (
                      <div className="activity-category-row" key={item.category}>
                        <span><strong>{item.category}</strong><b>{formatMoney(item.amount)}</b></span>
                        <i><span style={{ width: `${Math.min(100, (item.amount / maximumCategoryAmount) * 100)}%` }} /></i>
                      </div>
                    ))}</div>
                    : <p className="activity-empty">No expense categories yet.</p>}
                </section>
              </div>
              <p className="activity-privacy-note"><Icon name="shield" size={14} /> Data shown is scoped to this account. Receipt and finance images are indicated but raw image data is not exposed in the admin browser.</p>
            </div>
            <footer className="activity-dialog-footer"><button className="secondary-action" onClick={onClose}>Close</button></footer>
          </>}
    </section>
  </div>
}

function dialogDefaults(dialog, users) {
  const { type, record } = dialog
  if (type === 'user') return { mobile: record?.mobile || '', name: record?.name || '', monthlyBudget: record?.monthlyBudget ?? 30000 }
  if (type === 'transaction') return {
    userId: String(record?.userId || users[0]?.id || ''),
    title: record?.title || '',
    category: record?.category || '',
    amount: record?.amount ?? '',
    type: record?.type || 'expense',
    date: record?.date || new Date().toISOString().slice(0, 10),
    description: record?.description || '',
  }
  return {
    id: record?.id || globalThis.crypto.randomUUID(),
    category: record?.category || '',
    amount: record?.amount ?? '',
    title: record?.title || '',
    target: record?.target ?? '',
    saved: record?.saved ?? 0,
    name: record?.name || '',
    type: record?.type || '',
    balance: record?.balance ?? 0,
    ownerName: record?.ownerName || '',
    dueDate: record?.dueDate || new Date().toISOString().slice(0, 10),
    paid: record?.paid ?? false,
  }
}

function dialogFields(dialog, users) {
  if (dialog.type === 'user') return [
    ...(!dialog.record ? [{ key: 'mobile', label: 'Mobile number', required: true, inputMode: 'numeric', maxLength: 10 }] : []),
    { key: 'name', label: 'Full name', maxLength: 100 },
    { key: 'monthlyBudget', label: 'Monthly budget (₹)', type: 'number', required: true, min: 0.01, step: 0.01 },
  ]
  if (dialog.type === 'transaction') return [
    ...(!dialog.record ? [{ key: 'userId', label: 'User account', type: 'select', required: true, options: users.map((user) => ({ value: String(user.id), label: `${user.name || 'No name'} · ${user.mobile}` })) }] : []),
    { key: 'title', label: 'Title', required: true, maxLength: 120 },
    { key: 'category', label: 'Category', required: true, maxLength: 80 },
    { key: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 0.01, step: 0.01 },
    { key: 'type', label: 'Type', type: 'select', required: true, options: [{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }] },
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'description', label: 'Description', type: 'textarea', maxLength: 500 },
  ]
  if (dialog.module === 'categoryBudgets') return [
    { key: 'category', label: 'Category', required: true, maxLength: 80 },
    { key: 'amount', label: 'Budget limit (₹)', type: 'number', required: true, min: 0.01, step: 0.01 },
  ]
  if (dialog.module === 'goals') return [
    { key: 'title', label: 'Goal name', required: true, maxLength: 120 },
    { key: 'target', label: 'Target (₹)', type: 'number', required: true, min: 0.01, step: 0.01 },
    { key: 'saved', label: 'Saved so far (₹)', type: 'number', required: true, min: 0, step: 0.01 },
  ]
  if (dialog.module === 'accounts') return [
    { key: 'name', label: 'Account name', required: true, maxLength: 120 },
    { key: 'type', label: 'Account type', required: true, maxLength: 60 },
    { key: 'balance', label: 'Balance (₹)', type: 'number', required: true, step: 0.01 },
    { key: 'ownerName', label: 'Owner name', maxLength: 120 },
  ]
  return [
    { key: 'title', label: 'Bill name', required: true, maxLength: 120 },
    { key: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 0.01, step: 0.01 },
    { key: 'dueDate', label: 'Due date', type: 'date', required: true },
    { key: 'paid', label: 'Already paid', type: 'checkbox' },
  ]
}

function DatabasePage({
  tables,
  selectedTable,
  rowsData,
  loading,
  search,
  offset,
  onSelectTable,
  onSearch,
  onPageChange,
}) {
  const totalRecords = tables.reduce((sum, table) => sum + table.records, 0)
  const activeTable = tables.find((table) => table.name === selectedTable)
  const firstRow = rowsData.total ? offset + 1 : 0
  const lastRow = Math.min(offset + rowsData.rows.length, rowsData.total)
  return <>
    <section className="database-summary">
      <article className="admin-panel database-summary-card"><span className="database-summary-icon"><Icon name="database" /></span><span>DATABASE</span><strong>expense_tracker</strong><small>MySQL · localhost:3306</small></article>
      <article className="admin-panel database-summary-card"><span className="database-summary-icon table-icon"><Icon name="receipt" /></span><span>TABLES</span><strong>{tables.length}</strong><small>Expense tracker schema</small></article>
      <article className="admin-panel database-summary-card"><span className="database-summary-icon records-icon"><Icon name="trend" /></span><span>TOTAL RECORDS</span><strong>{totalRecords.toLocaleString('en-IN')}</strong><small>Across application tables</small></article>
    </section>
    <section className="admin-panel data-panel">
      <div className="admin-panel-heading"><div><h2>Choose a table</h2><p>Select a table to preview its live records. Use Users, Transactions or Finance to make changes.</p></div><span className="live-tag"><i /> CONNECTED</span></div>
      <div className="database-table-grid">
        {tables.map((table) => (
          <button
            className={`database-table-card ${selectedTable === table.name ? 'database-table-card-active' : ''} ${!table.canBrowse ? 'database-table-card-protected' : ''}`}
            disabled={!table.canBrowse}
            key={table.name}
            onClick={() => onSelectTable(table.name)}
            title={table.protectedReason || `Browse ${table.name}`}
          >
            <span className="database-table-card-icon"><Icon name={table.canBrowse ? 'database' : 'shield'} size={16} /></span>
            <span className="database-table-card-title">{table.name}</span>
            <span className="database-table-card-purpose">{table.purpose}</span>
            <span className="database-table-card-footer">
              <strong>{table.records.toLocaleString('en-IN')} rows</strong>
              <small>{table.canBrowse ? (selectedTable === table.name ? 'Selected' : 'View rows') : 'Protected'}</small>
            </span>
          </button>
        ))}
      </div>
      {!tables.length && <EmptyState title="No table metadata loaded" detail="Check the backend MySQL health status and try refreshing." />}
    </section>
    <section className="admin-panel data-panel database-record-panel">
      <div className="admin-panel-heading">
        <div>
          <h2>{activeTable?.name || 'Table records'} <span className="result-count">{rowsData.total}</span></h2>
          <p>{activeTable?.purpose || 'Choose a table above to see its rows.'} · Read-only preview</p>
        </div>
        <div className="table-controls">
          <label className="admin-search">
            <Icon name="search" size={15} />
            <input
              aria-label="Search table records"
              disabled={!rowsData.searchable || !activeTable?.canBrowse}
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder={rowsData.searchable ? 'Search this table…' : 'Search not available'}
            />
          </label>
        </div>
      </div>
      <div className="database-readonly-note">
        <Icon name="shield" size={14} />
        <span>Records shown here are for inspection. Manage data in the matching Users, Transactions or Finance section. OTP hashes and raw image data stay hidden; the browser shows masked OTP numbers and image-presence status.</span>
      </div>
      {loading && !rowsData.rows.length
        ? <EmptyState loading title="Loading table records" detail="Fetching the selected table from MySQL." />
        : rowsData.rows.length
          ? <div className="table-scroll"><table className="admin-table database-record-table">
            <thead><tr>{rowsData.columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead>
            <tbody>{rowsData.rows.map((row, index) => (
              <tr key={`${row.userId ?? 'row'}-${row.id ?? index}`}>
                {rowsData.columns.map((column) => (
                  <td key={column.key}>
                    {column.kind === 'boolean'
                      ? (Number(row[column.key]) ? 'On' : 'Off')
                      : row[column.key] == null || row[column.key] === ''
                        ? '—'
                        : String(row[column.key])}
                  </td>
                ))}
              </tr>
            ))}</tbody>
          </table></div>
          : <EmptyState
            loading={loading}
            title={search ? 'No matching rows' : 'No records in this table yet'}
            detail={search ? 'Try another search phrase.' : 'Records will appear here as users use the app.'}
          />}
      <div className="table-footer page-controls">
        <span>Showing {firstRow}–{lastRow} of {rowsData.total}</span>
        <div>
          <button onClick={() => onPageChange(Math.max(0, offset - 25))} disabled={offset === 0 || loading}>Previous</button>
          <button onClick={() => onPageChange(offset + 25)} disabled={offset + rowsData.rows.length >= rowsData.total || loading}>Next</button>
        </div>
      </div>
    </section>
    <section className="admin-panel endpoint-panel">
      <div className="admin-panel-heading"><div><h2>Admin API routes</h2><p>Protected management endpoints used by this dashboard</p></div></div>
      <div className="endpoint-list">{methodRoutes.map((route) => <div className="endpoint-row" key={route.path}><span className="method-get">{route.method}</span><code>{route.path}</code><span>{route.description}</span></div>)}</div>
    </section>
  </>
}

function EmptyState({ loading = false, title, detail }) {
  return <div className="empty-state"><span className="empty-state-icon"><Icon name={loading ? 'database' : 'receipt'} size={19} /></span><strong>{loading ? 'Loading live data…' : title}</strong><p>{loading ? 'Fetching records from your API.' : detail}</p></div>
}

export default AdminApp
