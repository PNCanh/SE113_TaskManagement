import { useEffect, useState, useSyncExternalStore } from 'react'
import { Login } from './modules/auth/components/Login'
import { Register } from './modules/auth/components/Register'
import { ResetPassword } from './modules/auth/components/ResetPassword'
import { Home } from './modules/dashboard/Home'
import { authApi, errorMessage, meApi, storeSession } from './shared/api'
import { clearSession, getSession, updateSessionUser, useSession } from './shared/auth/session'
import { LoadingState } from './shared/components/LoadingIndicator'

const PROTECTED = ['home', 'projects', 'tasks', 'kanban', 'notifications', 'users', 'settings']
const readRoute = () => window.location.hash.slice(1) || 'login'
const isProtected = (route: string) => PROTECTED.includes(route) || route.startsWith('projects/') || route.startsWith('kanban/')

function subscribeToRoute(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function navigate(nextRoute: string, replace = false) {
  const hash = `#${nextRoute}`
  if (window.location.hash === hash) return
  if (replace) {
    window.history.replaceState(null, '', hash)
    // replaceState does not fire a hashchange event.
    window.dispatchEvent(new Event('hashchange'))
  } else {
    window.location.hash = hash
  }
}

/** Đọc và xóa các tham số BE gắn vào URL sau khi chuyển hướng (Google / email khôi phục). */
function takeRedirectParams() {
  const params = new URLSearchParams(window.location.search)
  const result = {
    authCode: params.get('auth_code'),
    recoveryCode: params.get('recovery_code'),
    authError: params.get('auth_error'),
  }
  if (result.authCode || result.recoveryCode || result.authError) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
  }
  return result
}

const redirectParams = takeRedirectParams()

export default function App() {
  const session = useSession()
  const route = useSyncExternalStore(subscribeToRoute, readRoute)
  const [exchanging, setExchanging] = useState(Boolean(redirectParams.authCode))
  const [authError, setAuthError] = useState<string | null>(redirectParams.authError)

  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, '', '#login')
  }, [])

  // Đổi auth_code (sau khi đăng nhập Google) lấy session
  useEffect(() => {
    const code = redirectParams.authCode
    if (!code) return
    redirectParams.authCode = null
    authApi.exchange(code)
      .then(payload => {
        storeSession(payload, true)
        navigate(isProtected(readRoute()) ? readRoute() : 'home', true)
      })
      .catch(error => {
        setAuthError(errorMessage(error))
        navigate('login', true)
      })
      .finally(() => setExchanging(false))
  }, [])

  // Làm mới thông tin người dùng khi mở app
  useEffect(() => {
    if (!getSession()) return
    meApi.get().then(updateSessionUser).catch(() => undefined)
  }, [])

  // Đã đăng nhập mà đang ở trang đăng nhập -> vào trang chủ
  useEffect(() => {
    if (session && !exchanging && !isProtected(route) && route !== 'register' && route !== 'forgot-password') navigate('home', true)
  }, [session, route, exchanging])

  const logout = () => {
    const refreshToken = getSession()?.refreshToken
    if (refreshToken) authApi.logout(refreshToken).catch(() => undefined)
    clearSession()
    navigate('login', true)
  }

  if (exchanging) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4" aria-busy="true">
        <LoadingState label="Đang hoàn tất đăng nhập Google..." />
      </main>
    )
  }

  if (isProtected(route)) {
    if (!session) {
      return (
        <Login
          initialError={authError}
          onNavigateRegister={() => { setAuthError(null); navigate('register') }}
          onNavigateForgotPassword={() => { setAuthError(null); navigate('forgot-password') }}
          onLoginSuccess={() => navigate(route, true)}
        />
      )
    }
    return <Home route={route} onNavigate={navigate} onLogout={logout} />
  }

  if (route === 'register') {
    return <Register onNavigateLogin={() => navigate('login')} onRegistered={() => navigate('home', true)} />
  }

  if (route === 'forgot-password') {
    return <ResetPassword recoveryCode={redirectParams.recoveryCode} onNavigateLogin={() => { redirectParams.recoveryCode = null; navigate('login') }} />
  }

  if (session) return null

  return (
    <Login
      initialError={authError}
      onNavigateRegister={() => { setAuthError(null); navigate('register') }}
      onNavigateForgotPassword={() => { setAuthError(null); navigate('forgot-password') }}
      onLoginSuccess={() => navigate('home', true)}
    />
  )
}
