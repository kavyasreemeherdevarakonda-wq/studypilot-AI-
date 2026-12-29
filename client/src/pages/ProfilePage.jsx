import React, { useEffect, useState } from 'react';
import { Save, LogOut, Sun, Moon, Flame, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { profileUpdateSchema } from '../lib/validators';
import { Badge, Button, Card, Input, Select } from '../components/ui';

export function ProfilePage() {
  const { user, profile, updateProfile, signOut } = useAuth();
  const { theme } = useTheme();
  const toast = useToast();

  const [form, setForm] = useState({
    full_name: '',
    education_level: 'College',
    daily_study_goal_minutes: 120,
    preferred_level: 'Intermediate',
    theme: theme || 'light',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name || '',
        education_level: profile.education_level || 'College',
        daily_study_goal_minutes: profile.daily_study_goal_minutes || 120,
        preferred_level: profile.preferred_level || 'Intermediate',
        theme: profile.theme || theme || 'light',
      });
    }
  }, [profile, theme]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});

    const parsed = profileUpdateSchema.safeParse(form);
    if (!parsed.success) {
      const fe = {};
      parsed.error.issues.forEach((i) => (fe[i.path[0]] = i.message));
      setErrors(fe);
      return;
    }

    setSaving(true);
    try {
      await updateProfile(parsed.data);
      toast.success('Profile preferences saved!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
          Student Profile & Settings
        </h2>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
          Customize your daily study target, default AI explanation level, and appearance.
        </p>
      </div>

      {/* Overview Header Card */}
      <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#60A5FA] text-white flex items-center justify-center text-xl font-extrabold">
            {(profile?.full_name || 'S')[0].toUpperCase()}
          </div>
          <div>
            <p className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              {profile?.full_name || 'Student'}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{user?.email}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <Badge tone="blue">{profile?.preferred_level || 'Intermediate'}</Badge>
              <Badge tone="amber">
                <Flame className="w-3 h-3" /> {profile?.current_streak || 0} day streak
              </Badge>
              <Badge tone="neutral">
                <Target className="w-3 h-3" /> {profile?.daily_study_goal_minutes || 120}m/day
              </Badge>
            </div>
          </div>
        </div>
      </Card>

      {/* Settings Form */}
      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <Input
            id="profile-name"
            label="Full Name"
            value={form.full_name}
            onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
            error={errors.full_name}
          />

          <div className="grid sm:grid-cols-2 gap-4">
            <Select
              id="profile-edu"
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
              id="profile-goal"
              label="Daily Study Goal (minutes)"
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
              Default AI Explanation Level
            </span>
            <div className="grid grid-cols-3 gap-2">
              {['Beginner', 'Intermediate', 'Advanced'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, preferred_level: lvl }))}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition ${
                    form.preferred_level === lvl
                      ? 'bg-[#EFF6FF] dark:bg-blue-950/60 border-[#3B82F6] text-[#1D4ED8] dark:text-[#93C5FD]'
                      : 'bg-white dark:bg-[#0B1120] border-[#E7E2DA] dark:border-[#334155] text-[#64748B]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold uppercase tracking-wide text-[#475569] dark:text-[#94A3B8]">
              Theme Preference
            </span>
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'light', label: 'Light Mode (Cream)', icon: Sun },
                { id: 'dark', label: 'Dark Mode (Navy)', icon: Moon },
              ].map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, theme: opt.id }))}
                    className={`flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-semibold border transition ${
                      form.theme === opt.id
                        ? 'bg-[#EFF6FF] dark:bg-blue-950/60 border-[#3B82F6] text-[#1D4ED8] dark:text-[#93C5FD]'
                        : 'bg-white dark:bg-[#0B1120] border-[#E7E2DA] dark:border-[#334155] text-[#64748B]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E7E2DA] dark:border-[#1E293B]">
            <Button variant="dangerOutline" onClick={signOut}>
              <LogOut className="w-4 h-4" />
              Sign Out
            </Button>
            <Button type="submit" loading={saving}>
              <Save className="w-4 h-4" />
              Save Preferences
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
