import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import BackgroundLayer from '../components/common/BackgroundLayer'
import authApi from '../services/authApi'

export default function ForgotPassword() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!email) {
      setError(t('common.required'))
      return
    }

    setLoading(true)
    try {
      await authApi.requestPasswordReset(email)
      setSubmitted(true)
    } catch (err) {
      setError(err?.response?.data?.message || 'Gửi email thất bại: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 relative">
        <BackgroundLayer />
        <div className="max-w-md w-full glass-strong px-8 py-12 rounded-3xl text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-indigo-200/60 to-sky-200/60 dark:from-indigo-900/40 dark:to-sky-900/40 rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="text-3xl">📧</span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">{t('auth.checkEmail')}</h1>
          <p className="text-slate-600 dark:text-slate-300 mb-4">
            Nếu tài khoản với email <strong>{email}</strong> tồn tại, bạn sẽ nhận được email với hướng dẫn.
          </p>

          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
            Link sẽ hết hạn trong 30 phút.
          </p>

          <button
            onClick={() => navigate('/login')}
            className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 hover:shadow-lg hover:shadow-indigo-500/25 text-white py-2.5 rounded-xl font-bold transition-all"
          >
            {t('auth.backToLogin')}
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
              <span className="material-symbols-outlined text-[22px]">lock_reset</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('auth.resetPassword')}</h1>
          </div>

          <p className="text-slate-600 dark:text-slate-300 text-sm mb-6">
            Nhập email tài khoản của bạn và chúng tôi sẽ gửi hướng dẫn.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 dark:bg-red-900/20 border border-red-200/50 dark:border-red-800/50">
              <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wide">Email</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-400 dark:text-slate-500 text-[20px]">mail</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  disabled={loading}
                  className="w-full pl-10 pr-4 py-2.5 bg-white/60 dark:bg-white/5 border border-white/50 dark:border-white/10 rounded-xl focus:bg-white/90 dark:focus:bg-white/10 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 outline-none transition text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 disabled:opacity-50"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 hover:shadow-lg hover:shadow-indigo-500/25 disabled:opacity-50 text-white py-3 px-5 rounded-xl font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all"
            >
              <span>{loading ? 'Đang gửi...' : 'Gửi Email Đặt lại Mật khẩu'}</span>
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
