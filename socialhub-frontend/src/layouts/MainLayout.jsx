import { Outlet, useNavigate, useLocation, Navigate } from 'react-router-dom'
import Sidebar from '../components/common/Sidebar'
import Header from '../components/common/Header'
import BackgroundLayer from '../components/common/BackgroundLayer'
import { useAuth } from '../context/AuthContext'

export default function MainLayout() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const { user: authUser, isAuthenticated, isLoading } = useAuth()

  // Fallback to localStorage if authUser is not set in state yet
  const localUser = (() => {
    try {
      const raw = localStorage.getItem('user')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })()

  const currentUser = authUser || localUser

  if (isLoading) {
    return (
      <div className="w-full h-dvh flex items-center justify-center">
        <BackgroundLayer />
        <div className="w-8 h-8 border-4 border-indigo-300 dark:border-indigo-700 border-t-indigo-600 dark:border-t-indigo-400 rounded-full animate-spin" />
      </div>
    )
  }

  // Not loading and not authenticated and no user -> redirect to login
  if (!isAuthenticated && !currentUser) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="w-full h-dvh flex flex-col">
      <BackgroundLayer />

      {/* Mobile: header glass nổi; Desktop: hidden (Sidebar có search) */}
      <div className="md:hidden">
        <Header user={currentUser} />
      </div>

      {/* Main layout: Sidebar + Content */}
      <div className="flex-1 flex flex-col md:flex-row min-w-0 md:gap-0 md:p-3 md:ml-[calc(16rem+1.5rem)] md:mr-3">
        <Sidebar user={currentUser} navigate={navigate} location={location} />

        {/* Main content region: single scrollable area */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
