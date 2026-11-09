import { useEffect, useState } from 'react'
import { Login } from './modules/auth/components/Login'
import { Register } from './modules/auth/components/Register'
import { ResetPassword } from './modules/auth/components/ResetPassword'
import { Home } from './modules/dashboard/Home'

const readRoute = () => window.location.hash.slice(1) || 'login'

export default function App() {
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, '', '#login')
    const syncRoute = () => setRoute(readRoute())
    window.addEventListener('hashchange', syncRoute)
    return () => window.removeEventListener('hashchange', syncRoute)
  }, [])

  const navigate = (nextRoute: string, replace = false) => {
    if (replace) {
      window.history.replaceState(null, '', `#${nextRoute}`)
      setRoute(nextRoute)
    } else if (window.location.hash !== `#${nextRoute}`) {
      window.location.hash = nextRoute
    }
  }

  if (['home', 'projects', 'tasks', 'notifications', 'users', 'settings'].includes(route) || route.startsWith('projects/')) {
    return <Home route={route} onNavigate={navigate} onLogout={() => navigate('login', true)} />
  }

  if (route === 'register') {
    return <Register onNavigateLogin={() => navigate('login')} />
  }

  if (route === 'forgot-password') {
    return <ResetPassword onNavigateLogin={() => navigate('login')} />
  }

  return (
    <Login
      onNavigateRegister={() => navigate('register')}
      onNavigateForgotPassword={() => navigate('forgot-password')}
      onLoginSuccess={() => navigate('home')}
    />
  )
}
