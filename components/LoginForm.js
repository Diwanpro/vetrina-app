'use client'

import { useState } from 'react'
import { Montserrat } from 'next/font/google'
import { useRouter } from 'next/navigation'
import { getAppContext } from '@/lib/app-context'
import { describeDevice } from '@/lib/device'
import { registerDeviceSession } from '@/lib/sessions'
import { supabase } from '@/lib/supabase'

// At 160px wide the page still fits a 360x640 phone; at 165px it starts to
// scroll. The file is 640x460, so it stays sharp on 3x screens.
function Logo() {
  return (
    <img
      src="/vetrina-logo-full.png"
      alt="Vetrina"
      width="160"
      height="115"
      className="mx-auto block h-auto w-[160px] max-w-full bg-transparent object-contain"
    />
  )
}

// The company name is set as in the brand reference (logo-final.html):
// Montserrat ExtraBold, 0.28em tracking, gold.
const brandFont = Montserrat({ subsets: ['latin'], weight: '800', display: 'swap' })

// The developer's mark and name: under the product logo, above the fields.
function DeveloperMark() {
  return (
    <>
      {/* Decorative: the name is written right below it. */}
      <img
        src="/attia-logo.png"
        alt=""
        width="120"
        height="69"
        className="mx-auto mt-2 block h-auto w-[120px] max-w-full bg-transparent object-contain"
      />
      {/* The left padding balances the tracking after the last letter, so the
          name stays centred under the mark (same trick as the reference). */}
      <p
        dir="ltr"
        className={`${brandFont.className} mt-2 whitespace-nowrap pl-[0.28em] text-[10px] font-extrabold uppercase leading-[1.2] tracking-[0.28em] text-gold`}
      >
        ATTIA WEB SOLUTION
      </p>
    </>
  )
}

export default function LoginForm() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const email =
      username.trim().toLowerCase() === 'admin'
        ? 'admin@staff.vetrina.dz'
        : `${username.trim().toLowerCase()}@staff.vetrina.dz`

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password: pin,
    })

    if (authError) {
      setLoading(false)
      setError('بيانات الدخول غير صحيحة')
      return
    }

    try {
      await getAppContext() // Cache verified profile and check subscription before entry.
      // Register this device now that we have an authenticated session, so the
      // two-device cap is enforced before the user reaches the dashboard.
      try {
        const device = await describeDevice()
        await registerDeviceSession(supabase, {
          fingerprint: device.fingerprint,
          deviceName: device.name,
        })
      } catch { /* never block login on session bookkeeping */ }
      router.push('/dashboard') // Layout displays the lock screen when expired.
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }

  // pb-20 keeps the card clear of the links pinned to the bottom edge: with the
  // developer's mark the card is taller, and on short phones the two would
  // otherwise overlap.
  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center px-4 pt-8 pb-20">
      <div className="w-full max-w-md mx-auto bg-card rounded-2xl border border-white/5 px-5 py-8 shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col items-center mb-7">
          <Logo />
          <h1 className="sr-only">Vetrina</h1>
          <DeveloperMark />
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="username" className="mb-1.5 block text-sm text-neutral-400">
              اسم المستخدم
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-neutral-700 bg-[#141414] px-3 py-2.5 text-base text-neutral-100 outline-none transition focus:border-gold"
              required
            />
          </div>

          <div>
            <label htmlFor="pin" className="mb-1.5 block text-sm text-neutral-400">
              رمز PIN
            </label>
            <input
              id="pin"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full rounded-lg border border-neutral-700 bg-[#141414] px-3 py-2.5 text-base text-neutral-100 outline-none transition focus:border-gold"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-lg bg-gold py-2.5 text-base font-medium text-[#121212] transition hover:bg-[#c4a030] disabled:opacity-60"
          >
            {loading ? 'جاري الدخول...' : 'تسجيل الدخول'}
          </button>
        </form>
      </div>

      {error && (
        <div className="fixed top-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-lg border border-red-500/30 bg-red-950/90 px-4 py-2.5 text-center text-sm text-red-200 shadow-lg">
          {error}
        </div>
      )}

      <div className="absolute bottom-4 left-0 right-0 space-y-1.5 px-4 text-center">
        <p className="text-sm text-neutral-400">
          ليس لديك حساب؟{' '}
          <a href="/signup" className="text-gold underline transition hover:text-[#c4a030]">ابدأ تجربتك المجانية</a>
        </p>
        <p className="text-[11px] text-neutral-500">للدعم: 0798726063 | attiawebsite@gmail.com</p>
      </div>
    </main>
  )
}
