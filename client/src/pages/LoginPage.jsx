import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { GraduationCap, ArrowRight, Sparkles, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { loginSchema } from '../lib/validators';
import { Button, Input } from '../components/ui';

export function LoginPage() {
  const { user, signIn, isSupabaseConfigured } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    setErrors({});

    const parsed = loginSchema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors = {};
      for (const issue of parsed.error.issues) {
        fieldErrors[issue.path[0]] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      await signIn(parsed.data);
      toast.success('Welcome back to StudyPilot AI!');
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#0B1120] flex">
      {/* Left calm editorial panel */}
      <div className="hidden lg:flex lg:w-[48%] relative overflow-hidden bg-gradient-to-br from-[#EFF6FF] via-[#F2ECE4] to-[#FAF8F5] dark:from-[#0F172A] dark:via-[#111827] dark:to-[#0B1120] border-r border-[#E7E2DA] dark:border-[#1E293B] p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-lg text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
              StudyPilot <span className="text-[#3B82F6] dark:text-[#60A5FA]">AI</span>
            </span>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 dark:bg-[#1E293B] border border-[#E7E2DA] dark:border-[#334155] text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Powered by Google Gemini</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-[1.15]">
            Study calmer, retain faster, ace every exam.
          </h1>
          <p className="text-[#475569] dark:text-[#94A3B8] text-base leading-relaxed">
            Turn lecture PDFs into structured smart notes, interactive quizzes, and 3D flip
            flashcards—guided by an adaptive AI tutor that matches your exact level.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-2">
            {[
              { label: 'Adaptive Tutor', value: '3 Levels' },
              { label: 'Smart Tools', value: 'Notes · Quiz' },
              { label: 'Focus Engine', value: 'Pomodoro' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/85 dark:bg-[#111827] border border-[#E7E2DA] dark:border-[#1E293B] p-3.5"
              >
                <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">{item.value}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
          Your study materials, notes, and progress stay private and isolated per account.
        </p>
      </div>

      {/* Right auth form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5 justify-center mb-4">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-white flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-xl text-[#0F172A] dark:text-[#F8FAFC]">
              StudyPilot <span className="text-[#3B82F6] dark:text-[#60A5FA]">AI</span>
            </span>
          </div>

          <div className="bg-white dark:bg-[#111827] border border-[#E7E2DA] dark:border-[#1E293B] rounded-2xl shadow-card p-7 sm:p-8 space-y-6">
            <div>
              <h2 className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                Welcome back
              </h2>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
                Sign in to continue your study streak and access your library.
              </p>
            </div>

            {!isSupabaseConfigured && (
              <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-3.5 text-xs text-amber-800 dark:text-amber-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Supabase credentials required</p>
                  <p className="mt-0.5 opacity-90">
                    Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
                    <code className="font-mono">client/.env</code> to enable authentication.
                  </p>
                </div>
              </div>
            )}

            {serverError && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 p-3 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="relative">
                <Input
                  id="login-email"
                  label="Email Address"
                  type="email"
                  placeholder="you@university.edu"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  error={errors.email}
                  autoComplete="email"
                />
              </div>

              <Input
                id="login-password"
                label="Password"
                type="password"
                placeholder="Enter your password"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                error={errors.password}
                autoComplete="current-password"
              />

              <Button
                type="submit"
                className="w-full"
                size="lg"
                loading={submitting}
                disabled={!isSupabaseConfigured}
              >
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            <p className="text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
              New to StudyPilot AI?{' '}
              <Link
                to="/signup"
                className="font-semibold text-[#3B82F6] dark:text-[#60A5FA] hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
