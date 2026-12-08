import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { apiRequest } from '../services/api'
import { LotusLogo } from '../components/LotusLogo'

export function AdminLoginPage() {
  const navigate = useNavigate()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await apiRequest('/admin/auth/csrf/')
      await apiRequest('/admin/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ email: identifier, password }),
      })
      navigate('/admin')
    } catch (err: any) {
      setError(err.message || 'Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#252E17] px-4">
      <div className="w-full max-w-md bg-[#FAF6ED] p-8 sm:p-10 border border-[#C6A46B]/40 shadow-2xl">
        <div className="text-center mb-8">
          <LotusLogo className="justify-center" />
          <h1 className="font-serif-luxury text-3xl text-[#252E17] mt-5">Admin Studio</h1>
          <p className="text-xs text-[#6B645A] mt-1">Authorised Mrida Living India staff only · Secure HttpOnly session</p>
        </div>

        {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Admin Email or Username</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full bg-white border border-[#EDE2D2] px-3.5 py-2.5 text-sm"
              autoComplete="username"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-widest text-[#6B645A] mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-white border border-[#EDE2D2] px-3.5 py-2.5 text-sm"
              autoComplete="current-password"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn-olive w-full py-3.5 text-xs uppercase tracking-[0.2em] inline-flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" /> {loading ? 'Signing In...' : 'Sign In to Admin Studio'}
          </button>
        </form>
      </div>
    </div>
  )
}
