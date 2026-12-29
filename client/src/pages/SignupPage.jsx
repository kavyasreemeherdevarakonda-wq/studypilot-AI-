import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { GraduationCap, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { signupSchema } from '../lib/validators';
import { Button, Input, Select } from '../components/ui';

export function SignupPage() {
  const { user, signUp, isSupabaseConfigured } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    education_level: 'College',
    daily_study_goal_minutes: 120,
    preferred_level: 'Intermediate',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [verificationNotice, setVerificationNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    setErrors({});

    const parsed = signupSchema.safeParse(form);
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
      const data = await signUp(parsed.data);
      if (data?.session) {
        toast.success('Account created! Welcome to StudyPilot AI.');
        navigate('/', { replace: true });
      } else {
        setVerificationNotice(true);
        toast.info('Please verify your email address to activate your account.');
      }
    } catch (err) {
      setServerError(err.message || 'Could not create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#0B1120] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center justify-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="font-extrabold text-2xl text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
            StudyPilot <span className="text-[#3B82F6] dark:text-[#60A5FA]">AI</span>
          </span>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#E7E2DA] dark:border-[#1E293B] rounded-2xl shadow-card p-7 sm:p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              Create your study profile
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
              Personalize your daily goals and preferred AI explanation level.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-3.5 text-xs text-amber-800 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code className="font-mono">client/.env</code> to enable sign up.
              </span>
            </div>
          )}

          {verificationNotice ? (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-5 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h2 className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">Check your inbox</h2>
              <p className="text-sm text-[#475569] dark:text-[#CBD5E1]">
                We sent a confirmation link to <strong>{form.email}</strong>. Once verified, you can
                log in to your StudyPilot AI dashboard.
              </p>
              <Link to="/login">
                <Button className="mt-2">Go to Sign In</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {serverError && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 p-3 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{serverError}</span>
                </div>
              )}

              <Input
                id="signup-name"
                label="Full Name"
                placeholder="e.g. Ananya Sharma"
                value={form.full_name}
                onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                error={errors.full_name}
              />

              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  id="signup-email"
                  label="Email Address"
                  type="email"
                  placeholder="you@school.edu"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  error={errors.email}
                  autoComplete="email"
                />
                <Input
                  id="signup-password"
                  label="Password"
                  type="password"
                  placeholder="Min 6 characters"
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  error={errors.password}
                  autoComplete="new-password"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <Select
                  id="signup-edu"
                  label="Education Level"
                  value={form.education_level}
                  onChange={(e) => setForm((p) => ({ ...p, education_level: e.target.value }))}
                >
                  <option value="High School">High School</option>
                  <option value="College">College / Undergraduate</option>
                  <option value="Graduate">Graduate / Postgraduate</option>
                  <option value="Self-Learner">Self-Learner</option>
                </Select>

                <Input
                  id="signup-goal"
                  label="Daily Goal (Minutes)"
                  type="number"
                  min={15}
                  max={720}
                  value={form.daily_study_goal_minutes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, daily_study_goal_minutes: e.target.value }))
                  }
                  error={errors.daily_study_goal_minutes}
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold uppercase tracking-wide text-[#475569] dark:text-[#94A3B8]">
                  Preferred AI Explanation Level
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {['Beginner', 'Intermediate', 'Advanced'].map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, preferred_level: level }))}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition ${
                        form.preferred_level === level
                          ? 'bg-[#EFF6FF] dark:bg-blue-950/60 border-[#3B82F6] text-[#1D4ED8] dark:text-[#93C5FD]'
                          : 'bg-white dark:bg-[#0B1120] border-[#E7E2DA] dark:border-[#334155] text-[#475569] dark:text-[#94A3B8] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                loading={submitting}
                disabled={!isSupabaseConfigured}
              >
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#3B82F6] dark:text-[#60A5FA] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
