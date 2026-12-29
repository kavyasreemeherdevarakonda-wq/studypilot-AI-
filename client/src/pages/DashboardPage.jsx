import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Clock,
  CheckCircle2,
  CalendarClock,
  Sparkles,
  FileText,
  HelpCircle,
  Layers,
  Timer,
  ArrowRight,
  Circle,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { daysUntil, formatBytes, formatMinutes } from '../lib/validators';
import { Badge, Button, Card, EmptyState, LoadingSpinner } from '../components/ui';

function DailyGoalRing({ minutes, goalMinutes, pct }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, pct || 0));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-32 h-32 shrink-0">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          strokeWidth="10"
          className="stroke-[#F2ECE4] dark:stroke-[#1E293B]"
        />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="stroke-[#3B82F6] dark:stroke-[#60A5FA] transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC] leading-none">
          {clamped}%
        </span>
        <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mt-1">
          {minutes}/{goalMinutes}m
        </span>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async () => {
    try {
      setError('');
      const data = await api.get('/analytics/summary');
      setSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const toggleTask = async (task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await api.patch(`/tasks/${task.id}`, { status: nextStatus });
      toast.success(nextStatus === 'completed' ? 'Task completed!' : 'Task moved back to pending.');
      loadSummary();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your dashboard..." />;

  if (error) {
    return (
      <Card className="p-6 flex items-center gap-3 text-rose-600 dark:text-rose-400">
        <AlertCircle className="w-5 h-5 shrink-0" />
        <div className="flex-1 text-sm">{error}</div>
        <Button variant="outline" size="sm" onClick={loadSummary}>
          Retry
        </Button>
      </Card>
    );
  }

  const kpis = summary?.kpis || {};
  const firstName = (profile?.full_name || 'Student').split(' ')[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dateLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const quickActions = [
    {
      to: '/assistant',
      label: 'Ask AI Tutor',
      desc: 'Adaptive explanations',
      icon: Sparkles,
      color: 'bg-[#EFF6FF] text-[#2563EB] dark:bg-blue-950/60 dark:text-[#93C5FD]',
    },
    {
      to: '/materials',
      label: 'Upload & Notes',
      desc: 'PDF / TXT to smart notes',
      icon: FileText,
      color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300',
    },
    {
      to: '/quizzes',
      label: 'Generate Quiz',
      desc: 'MCQ & True/False',
      icon: HelpCircle,
      color: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300',
    },
    {
      to: '/flashcards',
      label: 'Study Flashcards',
      desc: '3D active recall',
      icon: Layers,
      color: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting Banner + Daily Goal Ring */}
      <div className="grid xl:grid-cols-3 gap-5">
        <Card className="xl:col-span-2 p-6 sm:p-7 bg-gradient-to-br from-white via-[#FAF8F5] to-[#EFF6FF] dark:from-[#111827] dark:via-[#111827] dark:to-[#0F1F3A] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#3B82F6] dark:text-[#60A5FA]">
              {dateLabel}
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
              {greeting}, {firstName}
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
              {kpis.todayMinutes >= kpis.dailyGoalMinutes
                ? 'Amazing consistency! You have already hit your daily study target.'
                : `You need ${Math.max(
                    0,
                    (kpis.dailyGoalMinutes || 120) - (kpis.todayMinutes || 0)
                  )} more focus minutes to hit today's goal.`}
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link to="/timer">
                <Button size="sm">
                  <Timer className="w-4 h-4" />
                  Start Focus Session
                </Button>
              </Link>
              <Link to="/planner">
                <Button variant="outline" size="sm">
                  <CalendarClock className="w-4 h-4" />
                  Open Planner
                </Button>
              </Link>
            </div>
          </div>

          <DailyGoalRing
            minutes={kpis.todayMinutes || 0}
            goalMinutes={kpis.dailyGoalMinutes || 120}
            pct={kpis.goalCompletionPct || 0}
          />
        </Card>

        {/* KPI Stack */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="p-4 flex flex-col justify-between">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Flame className="w-5 h-5" />
            </div>
            <div className="mt-3">
              <p className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {kpis.currentStreak || 0}d
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Study Streak</p>
            </div>
          </Card>

          <Card className="p-4 flex flex-col justify-between">
            <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/60 text-[#3B82F6] dark:text-[#60A5FA] flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div className="mt-3">
              <p className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {formatMinutes(kpis.weeklyMinutes || 0)}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">This Week</p>
            </div>
          </Card>

          <Card className="p-4 flex flex-col justify-between">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="mt-3">
              <p className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {kpis.completedTasks || 0}/{kpis.totalTasks || 0}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Tasks Done</p>
            </div>
          </Card>

          <Card className="p-4 flex flex-col justify-between">
            <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="mt-3">
              <p className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {kpis.avgQuizScore !== null && kpis.avgQuizScore !== undefined
                  ? `${kpis.avgQuizScore}%`
                  : '—'}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Avg Quiz Score</p>
            </div>
          </Card>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <Link key={action.to} to={action.to} className="group">
              <Card className="p-4 h-full flex items-center gap-3.5 hover:border-[#60A5FA] dark:hover:border-[#60A5FA] transition">
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${action.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] group-hover:text-[#3B82F6] dark:group-hover:text-[#60A5FA] transition">
                    {action.label}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">{action.desc}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:translate-x-0.5 transition shrink-0" />
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main Grid: Weekly Chart + Upcoming Exams */}
      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Weekly Study Progress
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Completed Pomodoro focus minutes over the last 7 days
              </p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-semibold text-[#3B82F6] dark:text-[#60A5FA] hover:underline"
            >
              Full Analytics →
            </Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary?.weeklyStudyTrend || []} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E2DA" className="dark:opacity-15" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  unit="m"
                />
                <Tooltip
                  cursor={{ fill: 'rgba(96, 165, 250, 0.08)' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E7E2DA',
                    backgroundColor: '#FFFFFF',
                    color: '#0F172A',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${value} min`, 'Focused']}
                />
                <Bar dataKey="minutes" fill="#60A5FA" radius={[8, 8, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Upcoming Exams Countdown */}
        <Card className="p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Upcoming Exams
            </h3>
            <Link
              to="/planner"
              className="text-xs font-semibold text-[#3B82F6] dark:text-[#60A5FA] hover:underline"
            >
              Manage
            </Link>
          </div>

          {summary?.upcomingExams?.length ? (
            <div className="space-y-3 flex-1">
              {summary.upcomingExams.map((exam) => {
                const days = daysUntil(exam.due_date);
                const tone = days <= 3 ? 'rose' : days <= 7 ? 'amber' : 'blue';
                return (
                  <div
                    key={exam.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF8F5] dark:bg-[#0B1120] border border-[#E7E2DA] dark:border-[#1E293B] p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {exam.title}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                        {exam.subjects?.name || 'General'} · {exam.due_date}
                      </p>
                    </div>
                    <Badge tone={tone} className="shrink-0">
                      {days === 0 ? 'Today' : days === 1 ? '1 day' : `${days}d left`}
                    </Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={CalendarClock}
              title="No exams scheduled"
              description="Add upcoming exam dates in Study Planner to track countdowns here."
            />
          )}
        </Card>
      </div>

      {/* Bottom Grid: Today's Schedule + Pending Tasks + Recent Materials */}
      <div className="grid lg:grid-cols-3 gap-5">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Today's Schedule
            </h3>
            <Badge tone="blue">{summary?.todaySchedule?.length || 0} items</Badge>
          </div>
          {summary?.todaySchedule?.length ? (
            <div className="space-y-2.5">
              {summary.todaySchedule.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => toggleTask(task)}
                  className="w-full flex items-center gap-3 text-left rounded-xl p-3 border border-[#E7E2DA] dark:border-[#1E293B] hover:bg-[#FAF8F5] dark:hover:bg-[#1E293B]/60 transition"
                >
                  {task.status === 'completed' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#94A3B8] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        task.status === 'completed'
                          ? 'line-through text-[#94A3B8]'
                          : 'text-[#0F172A] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {task.title}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {task.scheduled_time ? task.scheduled_time.slice(0, 5) : 'Anytime'} ·{' '}
                      {task.estimated_minutes || 45}m
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Clock}
              title="Clear schedule today"
              description="Add a study block in Planner to stay focused."
            />
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Tasks to Complete
            </h3>
            <Link
              to="/planner"
              className="text-xs font-semibold text-[#3B82F6] dark:text-[#60A5FA] hover:underline"
            >
              View All
            </Link>
          </div>
          {summary?.pendingTasksList?.length ? (
            <div className="space-y-2.5">
              {summary.pendingTasksList.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center gap-3 rounded-xl p-3 bg-[#FAF8F5] dark:bg-[#0B1120] border border-[#E7E2DA] dark:border-[#1E293B]"
                >
                  <button
                    type="button"
                    onClick={() => toggleTask(task)}
                    aria-label="Mark task complete"
                    className="text-[#94A3B8] hover:text-emerald-500 transition shrink-0"
                  >
                    <Circle className="w-5 h-5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
                      {task.title}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Due {task.due_date}
                    </p>
                  </div>
                  <Badge
                    tone={
                      task.priority === 'high'
                        ? 'rose'
                        : task.priority === 'medium'
                        ? 'amber'
                        : 'neutral'
                    }
                  >
                    {task.priority}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CheckCircle2}
              title="All caught up!"
              description="No pending tasks right now."
            />
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Recent Materials
            </h3>
            <Link
              to="/materials"
              className="text-xs font-semibold text-[#3B82F6] dark:text-[#60A5FA] hover:underline"
            >
              Upload
            </Link>
          </div>
          {summary?.recentMaterials?.length ? (
            <div className="space-y-2.5">
              {summary.recentMaterials.map((mat) => (
                <Link
                  key={mat.id}
                  to="/materials"
                  className="flex items-center gap-3 rounded-xl p-3 border border-[#E7E2DA] dark:border-[#1E293B] hover:bg-[#FAF8F5] dark:hover:bg-[#1E293B]/60 transition"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] dark:bg-blue-950/60 text-[#3B82F6] dark:text-[#60A5FA] flex items-center justify-center shrink-0 uppercase text-[10px] font-bold">
                    {mat.file_type}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                      {mat.title}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {mat.subjects?.name || 'General'} · {formatBytes(mat.file_size_bytes)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={FileText}
              title="No materials yet"
              description="Upload a PDF or TXT lecture file to unlock smart notes and quizzes."
            />
          )}
        </Card>
      </div>
    </div>
  );
}
