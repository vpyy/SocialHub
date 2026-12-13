import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import authApi from '../services/authApi'
import BackgroundLayer from '../components/common/BackgroundLayer'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()
  const { login, isAuthenticated, isLoading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const googleBtnRef = useRef(null)

  // Redirect if already authenticated
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate('/', { replace: true })
    }
  }, [isAuthenticated, isLoading, navigate])

  // Get message from URL params
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.has('message')) {
      setError(decodeURIComponent(params.get('message')))
    }
  }, [location.search])

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const result = await login(email, password)
      if (result.success) {
        navigate('/')
      } else {
        setError(result.error)
      }
    } catch (err) {
      setError('Lỗi kết nối: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleLogin = async (googleIdToken) => {
    setError('')
    setGoogleLoading(true)

    try {
      const response = await authApi.authenticateWithGoogle(googleIdToken)
      if (response.data) {
        const { token, user: userData } = response.data
        // Set token and redirect
        localStorage.setItem('token', token)
        if (userData) {
          localStorage.setItem('user', JSON.stringify(userData))
        }
        navigate('/')
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Google login failed')
    } finally {
      setGoogleLoading(false)
    }
  }

  // Initialize Google Sign-In — chỉ khi có VITE_GOOGLE_CLIENT_ID
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => {
      const google = window.google
      if (!google) return
      google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (res) => handleGoogleLogin(res.credential),
      })
      google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        locale: 'vi',
      })
    }
    document.head.appendChild(script)

    return () => {
      document.head.removeChild(script)
    }
  }, [GOOGLE_CLIENT_ID])

  return (
    <div className="min-h-screen flex relative">
      <BackgroundLayer />

      {/* Left Side - Form */}
      <div className="flex-1 flex flex-col justify-center px-6 md:px-8 lg:px-12 py-12">
        <div className="w-full max-w-md mx-auto">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 flex items-center justify-center text-white shadow-md">
              <span className="material-symbols-outlined text-[22px]">hub</span>
            </div>
            <div>
              <p className="text-xl font-extrabold text-zinc-900 dark:text-zinc-100">SocialHub</p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 uppercase tracking-wider font-semibold">{t('common.tagline')}</p>
            </div>
          </div>

          {/* Heading */}
          <div className="mb-8">
            <h1 className="text-3xl font-extrabold text-zinc-900 mb-2">Kết nối bạn bè</h1>
            <p className="text-zinc-500 text-sm">Đăng nhập để tiếp tục chia sẻ khoảnh khắc với bạn bè</p>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2">
              <span className="material-symbols-outlined text-red-600 text-[18px]">error</span>
              <p className="text-xs text-red-900 font-medium">{error}</p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4 mb-6">
            {/* Email/Username */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wide">Email hoặc Tên người dùng</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 material-symbols-outlined text-zinc-400 text-[20px]">alternate_email</span>
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com hoặc @username"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-white/50 dark:border-white/10 bg-white/60 dark:bg-white/5 focus:bg-white/90 dark:focus:bg-white/10 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none transition text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400"
                  disabled={loading}
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wide">Mật khẩu</label>
                <button
                  type="button"
                  className="text-xs text-emerald-600 hover:text-emerald-800 font-semibold transition"
                  onClick={() => navigate('/forgot-password')}
                >
                  Quên mật khẩu?
                </button>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 material-symbols-outlined text-zinc-400 text-[20px]">key</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-white/50 dark:border-white/10 bg-white/60 dark:bg-white/5 focus:bg-white/90 dark:focus:bg-white/10 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none transition text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400"
                  disabled={loading}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 transition"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Remember */}
            <div className="flex items-center pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" defaultChecked className="w-4 h-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500/30" />
                <span className="text-xs font-medium text-zinc-600">Ghi nhớ đăng nhập trên thiết bị này</span>
              </label>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:shadow-lg hover:shadow-emerald-500/25 disabled:opacity-50 text-white py-3 px-5 rounded-xl font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all mt-2"
            >
              <span>{loading ? 'Đang xác thực...' : 'Đăng nhập vào SocialHub'}</span>
              {!loading && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
            </button>
          </form>

          {/* Divider + Google login — chỉ hiện khi cấu hình VITE_GOOGLE_CLIENT_ID */}
          {GOOGLE_CLIENT_ID && (
            <>
              <div className="relative mb-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-zinc-300/70"></div>
                </div>
                <div className="relative flex justify-center">
                  <span className="px-3 text-zinc-500 dark:text-zinc-400 text-xs font-medium">Hoặc tiếp tục với</span>
                </div>
              </div>

              <div className="mb-6">
                <div ref={googleBtnRef} />
                {googleLoading && (
                  <p className="text-xs text-center text-zinc-500 mt-2">Đang xác thực Google…</p>
                )}
              </div>
            </>
          )}

          {/* Switch to Register */}
          <div className="text-center pt-3 border-t border-zinc-300/70 dark:border-white/10">
            <p className="text-xs text-zinc-500">
              Chưa có tài khoản SocialHub?
              <button
                onClick={() => navigate('/register')}
                className="text-emerald-600 font-bold hover:underline ml-1"
              >
                Đăng ký ngay
              </button>
            </p>
          </div>
        </div>
      </div>

      {/* Right Side - Content (Hidden on mobile) */}
      <div className="hidden lg:flex flex-1 flex-col justify-center items-center px-8 py-12">
        <div className="max-w-md w-full">
          {/* Illustration or Content */}
          <div className="rounded-3xl p-8 border border-white/40 dark:border-white/10 bg-white/50 dark:bg-white/5 backdrop-blur-xl shadow-lg shadow-black/5">
            <div className="space-y-6">
              <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white mx-auto">
                <span className="material-symbols-outlined text-4xl">people</span>
              </div>

              <div className="text-center space-y-3">
                <h2 className="text-2xl font-bold text-zinc-900">Kết nối bạn bè</h2>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  Không gian thu nhỏ ấm áp để trò chuyện, chia sẻ khoảnh khắc và giữ liên lạc cùng những người thân thiết mỗi ngày.
                </p>
              </div>

              {/* Features */}
              <div className="space-y-3 pt-4 border-t border-zinc-200">
                {[
                  { icon: 'favorite', label: 'Chia sẻ khoảnh khắc' },
                  { icon: 'forum', label: 'Trò chuyện với bạn' },
                  { icon: 'bookmark', label: 'Lưu bài viết yêu thích' },
                ].map((feature, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
                      <span className="material-symbols-outlined text-[18px]">{feature.icon}</span>
                    </div>
                    <span className="text-sm font-medium text-zinc-700">{feature.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
