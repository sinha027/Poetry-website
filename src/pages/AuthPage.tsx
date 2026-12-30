import React, { useState } from 'react';
import { motion } from 'motion/react';
import { BookOpen } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function AuthPage({ mode = 'login' }: { mode?: 'login' | 'register' | 'author-apply' }) {
  const {
    signInWithGoogle,
    registerWithEmail,
    signInWithEmail,
    navigate,
  } = useApp();

  const [tab, setTab] = useState<'login' | 'register'>(mode === 'register' ? 'register' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleGoogle = async () => {
    setAuthError('');
    setBusy(true);
    try {
      await signInWithGoogle();
      navigate({ name: 'home' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      if (tab === 'register') {
        await registerWithEmail(name, email, password);
      } else {
        await signInWithEmail(email, password);
      }
      navigate({ name: 'home' });
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('operation-not-allowed')) {
        setAuthError(
          'Email & Password sign-in is not yet enabled in this Firebase project. Please use Google Sign-In above, or enable Email/Password under Firebase Console → Authentication → Sign-in method.'
        );
      } else {
        setAuthError(raw);
      }
    } finally {
      setBusy(false);
    }
  };

  // Redirect former /become-author mode cleanly to public poetry book reading
  if (mode === 'author-apply') {
    return (
      <main className="max-w-[660px] mx-auto px-6 py-20">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="luxe-frame-glow rounded-[30px] border border-[#DFD6C7] dark:border-[#2E2924] bg-[#FCF9F4] dark:bg-[#1B1815] p-10 text-center book-cover-shadow"
        >
          <BookOpen className="w-7 h-7 text-[#8C3B2B] dark:text-[#C9735B] mx-auto mb-4" />
          <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
            Open Poetry Book
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#1F1B18] dark:text-[#F4EFE7] mb-3">
            Read Magical Love Freely
          </h1>
          <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] leading-relaxed mb-8">
            Magical Love is open for everyone to read without signing in. Sign in with Gmail only
            when you wish to like a poem, leave a note, or save your favorites.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate({ name: 'read' })}
              className="btn-luxury px-7 py-3 text-sm rounded-full bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors cursor-pointer"
            >
              Read the Poetry Book
            </button>
            <button
              type="button"
              onClick={() => navigate({ name: 'home' })}
              className="btn-luxury px-6 py-3 text-sm rounded-full border border-[#DFD6C7] dark:border-[#2E2924] hover:border-[#B49A68] transition-colors cursor-pointer"
            >
              Return to Cover
            </button>
          </div>
        </motion.div>
      </main>
    );
  }

  // Standard Reader Login / Register View
  return (
    <main className="max-w-[480px] mx-auto px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="luxe-frame-glow rounded-[30px] border border-[#E5DDD0] dark:border-[#2B2622] bg-[#FAF7F2] dark:bg-[#1B1815] p-8 sm:p-10 book-cover-shadow"
      >
        <p className="text-xs tracking-[0.2em] uppercase text-[#8C3B2B] dark:text-[#C9735B] mb-2">
          Magical Love · The Collection of Poems
        </p>
        <h1 className="font-editorial text-3xl text-[#1F1B18] dark:text-[#EFEAE2] mb-2">
          {tab === 'login' ? 'Sign in with Gmail' : 'Create your reader account'}
        </h1>
        <p className="text-sm text-[#7A6F64] dark:text-[#9C9185] mb-7 leading-relaxed">
          Reading Magical Love is always open without signing in. Sign in with your Gmail account to
          like poems and leave reader notes.
        </p>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="btn-luxury w-full py-3 px-4 text-sm rounded-full font-medium bg-[#1F1B18] text-[#FAF7F2] dark:bg-[#EFEAE2] dark:text-[#161412] hover:bg-[#8C3B2B] dark:hover:bg-[#C9735B] dark:hover:text-[#FAF7F2] transition-colors disabled:opacity-50 cursor-pointer mb-6"
        >
          {busy ? 'Signing in...' : 'Continue with Google (Gmail)'}
        </button>

        <div className="relative text-center my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#E5DDD0] dark:border-[#2B2622]" />
          </div>
          <span className="relative px-3 text-xs bg-[#FAF7F2] dark:bg-[#1B1815] text-[#7A6F64] dark:text-[#9C9185]">
            or with email
          </span>
        </div>

        <div className="flex gap-1 p-1 rounded-full border border-[#E5DDD0] dark:border-[#2B2622] bg-[#F2ECE1]/60 dark:bg-[#221E1A] mb-6">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setAuthError('');
            }}
            className={`flex-1 py-2 rounded-full text-xs uppercase tracking-[0.14em] transition-all cursor-pointer ${
              tab === 'login'
                ? 'bg-[#FCF9F4] dark:bg-[#161412] text-[#1F1B18] dark:text-[#EFEAE2] font-medium shadow-sm'
                : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setAuthError('');
            }}
            className={`flex-1 py-2 rounded-full text-xs uppercase tracking-[0.14em] transition-all cursor-pointer ${
              tab === 'register'
                ? 'bg-[#FCF9F4] dark:bg-[#161412] text-[#1F1B18] dark:text-[#EFEAE2] font-medium shadow-sm'
                : 'text-[#7A6F64] dark:text-[#9C9185] hover:text-[#1F1B18] dark:hover:text-[#EFEAE2]'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-4">
          {tab === 'register' && (
            <div>
              <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#7A6F64] dark:text-[#9C9185] mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 text-sm rounded-xl bg-transparent border border-[#E5DDD0] dark:border-[#2B2622] focus:outline-none focus:border-[#B49A68]"
            />
          </div>

          {authError && (
            <p className="text-xs text-red-700 dark:text-red-400 leading-relaxed">{authError}</p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-luxury w-full py-2.5 text-sm rounded-full border border-[#1F1B18] dark:border-[#EFEAE2] text-[#1F1B18] dark:text-[#EFEAE2] hover:bg-[#1F1B18] hover:text-[#FAF7F2] dark:hover:bg-[#EFEAE2] dark:hover:text-[#161412] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {tab === 'login' ? 'Sign In with Email' : 'Create Reader Account'}
          </button>
        </form>

        <div className="mt-7 pt-5 border-t border-[#E5DDD0] dark:border-[#2B2622] text-center">
          <button
            type="button"
            onClick={() => navigate({ name: 'read' })}
            className="text-xs text-[#8C3B2B] dark:text-[#C9735B] hover:underline cursor-pointer"
          >
            Continue reading Magical Love without signing in →
          </button>
        </div>
      </motion.div>
    </main>
  );
}
