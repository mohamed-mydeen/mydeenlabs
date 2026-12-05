import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Lock, Mail, User, Eye, EyeOff, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { HYBRID_EASE } from '../components/MotionPrimitives';
import { OfflineOverlay } from '../components/OfflineOverlay';

export const RegisterPage: React.FC = () => {
  const { user, signUp, isConfigured } = useAuth();
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmNotice, setConfirmNotice] = useState(false);

  useEffect(() => {
    if (user) {
      navigate('/sites', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    const { error: signUpError, needsEmailConfirm } = await signUp(email, password, fullName);
    setSubmitting(false);

    if (signUpError) {
      setError(signUpError);
      return;
    }
    if (needsEmailConfirm) {
      setConfirmNotice(true);
    }
  };

  return (
    <div className="min-h-screen text-[#181818] dark:text-[#f2efe9] flex flex-col justify-center items-center px-4 py-10">
      <motion.div
        initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: HYBRID_EASE }}
        className="w-full max-w-md"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-full bg-[#181818] text-[#F2EFE9] dark:bg-[#E06300] dark:text-[#181818] flex items-center justify-center font-display font-bold text-base border-2 border-[#181818] shadow-[3px_3px_0_#181818] mb-3">
            /m
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight">
            Create Your Workspace
          </h1>
          <p className="text-xs font-mono opacity-70 mt-1">
            MetricBox &bull; Analytics &amp; Contact API
          </p>
        </div>

        <div className="hybrid-panel rounded-xl overflow-hidden">
          <div className="h-10 bg-[#EAE6DF] dark:bg-[#222222] border-b-2 border-[#181818] dark:border-white/25 px-4 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
            </div>
            <span className="text-[11px] font-mono opacity-75">auth://register</span>
          </div>

          {confirmNotice ? (
            <div className="p-6 sm:p-7 text-center space-y-3">
              <CheckCircle2 size={32} className="text-emerald-600 mx-auto" />
              <h2 className="font-display font-bold text-lg">Check your email</h2>
              <p className="text-xs opacity-75 leading-relaxed">
                We sent a confirmation link to <strong className="font-mono">{email}</strong>. Confirm your email, then sign in to add your website and get your API key.
              </p>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#E06300] text-[#181818] text-xs font-semibold neo-btn"
              >
                <span>Go to Sign In</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
              {!isConfigured && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>Supabase environment variables are not configured yet.</span>
                </div>
              )}

              <AnimatePresence>
                {error && (
                  <motion.p
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: -3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="text-xs font-medium text-red-700 dark:text-red-400 flex items-center gap-1.5"
                  >
                    <AlertCircle size={13} className="shrink-0" />
                    <span>{error}</span>
                  </motion.p>
                )}
              </AnimatePresence>

              <div>
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider mb-1.5 opacity-80">
                  Full Name
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-55" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Your name"
                    className="hybrid-input pl-10 pr-4 py-2.5 min-h-[42px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider mb-1.5 opacity-80">
                  Email Address
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-55" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="you@example.com"
                    className="hybrid-input pl-10 pr-4 py-2.5 min-h-[42px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider mb-1.5 opacity-80">
                  Password (min 8 chars)
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-55" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="••••••••••••"
                    className="hybrid-input pl-10 pr-10 py-2.5 min-h-[42px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 opacity-55 hover:opacity-100 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <motion.button
                type="submit"
                disabled={submitting}
                whileTap={reduced ? undefined : { scale: 0.985 }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 min-h-[44px] rounded-lg bg-[#E06300] text-[#181818] font-semibold text-sm neo-btn cursor-pointer disabled:opacity-50"
              >
                <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
                {!submitting && <ArrowRight size={15} />}
              </motion.button>

              <p className="text-[11px] font-mono text-center opacity-75 pt-1">
                Already have an account?{' '}
                <Link to="/login" className="font-bold text-[#E06300] hover:underline">
                  Sign In
                </Link>
              </p>
            </form>
          )}
        </div>
      </motion.div>
      <OfflineOverlay />
    </div>
  );
};
