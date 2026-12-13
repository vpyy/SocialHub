import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import BackgroundLayer from '../components/common/BackgroundLayer'
import authApi from '../services/authApi'

export default function ResetPassword() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('form') // form | success | error | invalid
  const [message, setMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordStrength, setPasswordStrength] = useState(0)

  const token = searchParams.get('token')

  useEffect(() => {
    if (!token) {
      setStatus('invalid')
      setMessage('Link không hợp lệ hoặc đã hết hạn')
    }
  }, [token])

  const calculatePasswordStrength = (pwd) => {
    let strength = 0
    if (pwd.length >= 8) strength++
    if (pwd.length >= 12) strength++
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) strength++
    if (/\d/.test(pwd)) strength++
    if (/[^a-zA-Z0-9]/.test(pwd)) strength++
    return strength
  }

  const handlePasswordChange = (e) => {
    const pwd = e.target.value
    setPassword(pwd)
    setPasswordStrength(calculatePasswordStrength(pwd))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage('')

    if (!password || !confirmPassword) {
      setMessage('Vui lòng nhập mật khẩu')
      return
    }

    if (password !== confirmPassword) {
      setMessage('Mật khẩu xác nhận không khớp')
      return
    }

    if (password.length < 8) {
      setMessage('Mật khẩu phải có ít nhất 8 ký tự')
      return
    }

    if (passwordStrength < 3) {
      setMessage('Mật khẩu phải bao gồm chữ hoa, chữ thường, số và ký tự đặc biệt')
      return
    }

    setLoading(true)
    try {
      await authApi.resetPassword(token, password)
      setStatus('success')
      setMessage('✅ Mật khẩu đã được đặt lại thành công!')
      setTimeout(() => {
        navigate('/login')
      }, 3000)
    } catch (error) {
      setStatus('error')
      setMessage(error?.response?.data?.message || 'Đặt lại mật khẩu thất bại: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  if (status === 'invalid') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 relative">
        <BackgroundLayer />
        <div className="max-w-md w-full glass-strong px-8 py-12 rounded-3xl text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-rose-200/60 to-red-200/60 dark:from-rose-900/40 dark:to-red-900/40 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="text-3xl">❌</span>
          </div>

          <h1 className="text-2xl font-bold text-rose-600 dark:text-rose-400 mb-2">{t('post.notFound')}</h1>
          <p className="text-slate-600 dark:text-slate-300 mb-6">{message}</p>

          <button
            onClick={() => navigate('/forgot-password')}
            className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 hover:shadow-lg hover:shadow-indigo-500/25 text-white py-2.5 rounded-xl font-bold transition-all"
          >
            Yêu cầu Link Mới
          </button>
        </div>
      </div>
    )
  }

  if (status === 'success') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 relative">
        <BackgroundLayer />
        <div className="max-w-md w-full glass-strong px-8 py-12 rounded-3xl text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-emerald-200/60 to-teal-200/60 dark:from-emerald-900/40 dark:to-teal-900/40 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="text-3xl">✅</span>
          </div>

          <h1 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mb-2">Thành Công!</h1>
          <p className="text-slate-600 dark:text-slate-300 mb-6">{message}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">Đang chuyển hướng...</p>
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 relative">
        <BackgroundLayer />
        <div className="max-w-md w-full glass-strong px-8 py-12 rounded-3xl text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-rose-200/60 to-red-200/60 dark:from-rose-900/40 dark:to-red-900/40 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="text-3xl">❌</span>
          </div>

          <h1 className="text-2xl font-bold text-rose-600 dark:text-rose-400 mb-2">Đặt Lại Thất Bại</h1>
          <p className="text-slate-600 dark:text-slate-300 mb-6">{message}</p>

          <button
            onClick={() => navigate('/forgot-password')}
            className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 hover:shadow-lg hover:shadow-indigo-500/25 text-white py-2.5 rounded-xl font-bold transition-all"
          >
            Yêu cầu Link Mới
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative">
      <BackgroundLayer />
      <div className="max-w-md w-full">
        <div className="glass-strong px-8 py-12 rounded-3xl">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#f093fb] to-[#f5576c] flex items-center justify-center text-white shadow-md">
              <span className="material-symbols-outlined text-[22px]">lock</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('auth.resetPassword')}</h1>
          </div>

          <p className="text-slate-600 dark:text-slate-300 text-sm mb-6">
            Nhập mật khẩu mới của bạn. Mật khẩu phải mạnh.
          </p>

          {message && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 dark:bg-red-900/20 border border-red-200/50 dark:border-red-800/50">
              <p className="text-sm text-red-700 dark:text-red-300">{message}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Password Input */}
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wide">Mật khẩu Mới</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400 dark:text-slate-500 text-[20px]">key</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={handlePasswordChange}
                  placeholder="••••••••••"
                  disabled={loading}
                  className="w-full pl-10 pr-11 py-2.5 bg-white/60 dark:bg-white/5 border border-white/50 dark:border-white/10 rounded-xl focus:bg-white/90 dark:focus:bg-white/10 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>

              {/* Password Strength */}
              {password && (
                <div className="mt-2">
                  <div className="flex gap-1">
                    {[...Array(5)].map((_, i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full ${
                          i < passwordStrength
                            ? passwordStrength <= 2
                              ? 'bg-rose-500'
                              : passwordStrength <= 3
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {passwordStrength <= 2 ? 'Yếu' : passwordStrength <= 3 ? 'Trung bình' : 'Mạnh'}
                  </p>
                </div>
              )}
            </div>

            {/* Confirm Password Input */}
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wide">Xác Nhận Mật khẩu</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400 dark:text-slate-500 text-[20px]">check_circle</span>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••"
                  disabled={loading}
                  className="w-full pl-10 pr-11 py-2.5 bg-white/60 dark:bg-white/5 border border-white/50 dark:border-white/10 rounded-xl focus:bg-white/90 dark:focus:bg-white/10 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {showConfirmPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>

              {confirmPassword && password !== confirmPassword && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">✗ Mật khẩu không khớp</p>
              )}

              {confirmPassword && password === confirmPassword && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">✓ Mật khẩu khớp</p>
              )}
            </div>

            {/* Requirements */}
            <div className="mt-4 p-3 bg-blue-500/10 dark:bg-blue-900/20 rounded-xl border border-blue-200/50 dark:border-blue-800/50">
              <p className="text-xs font-bold text-blue-700 dark:text-blue-300 mb-2">Yêu cầu Mật khẩu:</p>
              <ul className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
                <li className={password.length >= 8 ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                  {password.length >= 8 ? '✓' : '•'} Ít nhất 8 ký tự
                </li>
                <li className={/[a-z]/.test(password) && /[A-Z]/.test(password) ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                  {/[a-z]/.test(password) && /[A-Z]/.test(password) ? '✓' : '•'} Chữ hoa & chữ thường
                </li>
                <li className={/\d/.test(password) ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                  {/\d/.test(password) ? '✓' : '•'} Ít nhất một số
                </li>
                <li className={/[^a-zA-Z0-9]/.test(password) ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                  {/[^a-zA-Z0-9]/.test(password) ? '✓' : '•'} Ký tự đặc biệt (!@#$%^&*)
                </li>
              </ul>
            </div>

            <button
              type="submit"
              disabled={loading || !password || !confirmPassword || passwordStrength < 3}
              className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 hover:shadow-lg hover:shadow-indigo-500/25 disabled:opacity-50 text-white py-3 px-5 rounded-xl font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all"
            >
              <span>{loading ? 'Đang xử lý...' : 'Đặt Lại Mật khẩu'}</span>
              {!loading && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
            </button>
          </form>

          <div className="mt-6 text-center pt-6 border-t border-white/40 dark:border-white/10">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Nhớ mật khẩu?{' '}
              <button
                onClick={() => navigate('/login')}
                className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
              >
                {t('auth.login')}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
