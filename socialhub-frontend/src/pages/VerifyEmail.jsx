import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import BackgroundLayer from '../components/common/BackgroundLayer'
import authApi from '../services/authApi'

export default function VerifyEmail() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState('loading') // loading | success | error
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [resendLoading, setResendLoading] = useState(false)

  const token = searchParams.get('token')

  useEffect(() => {
    if (!token) {
      setStatus('error')
      setMessage('Token không tồn tại')
      return
    }

    verifyEmail(token)
  }, [token])

  const verifyEmail = async (verifyToken) => {
    try {
      setStatus('loading')
      await authApi.verifyEmail(verifyToken)
      setStatus('success')
      setMessage('✅ Email đã được xác minh thành công!')
      setTimeout(() => {
        navigate('/login', { state: { message: 'Email xác minh thành công. Vui lòng đăng nhập.' } })
      }, 3000)
    } catch (error) {
      setStatus('error')
      setMessage(error?.response?.data?.message || 'Xác minh email thất bại: ' + error.message)
    }
  }

  const handleResendEmail = async () => {
    if (!email) {
      setMessage('Vui lòng nhập email')
      return
    }

    setResendLoading(true)
    try {
      await authApi.resendVerificationEmail(email)
      setMessage('✅ Email xác minh đã được gửi lại.')
    } catch (error) {
      setMessage(error?.response?.data?.message || 'Gửi lại email thất bại: ' + error.message)
    } finally {
      setResendLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative">
      <BackgroundLayer />
      <div className="max-w-md w-full">
        <div className="glass-strong px-8 py-12 rounded-3xl text-center">
          {status === 'loading' && (
            <>
              <div className="flex justify-center mb-6">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">{t('post.loading')}</h1>
              <p className="text-slate-600 dark:text-slate-300">Vui lòng chờ</p>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 bg-gradient-to-br from-emerald-200/60 to-teal-200/60 dark:from-emerald-900/40 dark:to-teal-900/40 rounded-full flex items-center justify-center">
                  <span className="text-3xl">✅</span>
                </div>
              </div>
              <h1 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mb-2">Xác minh Thành Công!</h1>
              <p className="text-slate-600 dark:text-slate-300 mb-6">{message}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">Đang chuyển hướng...</p>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 bg-gradient-to-br from-rose-200/60 to-red-200/60 dark:from-rose-900/40 dark:to-red-900/40 rounded-full flex items-center justify-center">
                  <span className="text-3xl">❌</span>
                </div>
              </div>
              <h1 className="text-2xl font-bold text-rose-600 dark:text-rose-400 mb-2">Xác minh Thất Bại</h1>
              <p className="text-slate-600 dark:text-slate-300 mb-6">{message}</p>

              <div className="space-y-3">
                <p className="text-sm text-slate-500 dark:text-slate-400">Link xác minh có thể đã hết hạn.</p>

                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400 dark:text-slate-500 text-[20px]">mail</span>
                  <input
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-white/60 dark:bg-white/5 border border-white/50 dark:border-white/10 rounded-xl focus:bg-white/90 dark:focus:bg-white/10 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400"
                  />
                </div>

                <button
                  onClick={handleResendEmail}
                  disabled={resendLoading}
                  className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 hover:shadow-lg hover:shadow-indigo-500/25 disabled:opacity-50 text-white py-2.5 rounded-xl font-bold transition-all"
                >
                  {resendLoading ? 'Đang gửi...' : 'Gửi lại Email'}
                </button>

                <button
                  onClick={() => navigate('/login')}
                  className="w-full border border-white/40 dark:border-white/10 text-slate-700 dark:text-slate-300 py-2.5 rounded-xl hover:bg-white/50 dark:hover:bg-white/10 font-bold transition-all"
                >
                  {t('auth.backToLogin')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
