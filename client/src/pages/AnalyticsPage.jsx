import React, { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Clock, CheckCircle2, Trophy, Target, Layers, AlertCircle } from 'lucide-react';
import { api } from '../lib/apiClient';
import { formatMinutes } from '../lib/validators';
import { Button, Card, EmptyState, LoadingSpinner } from '../components/ui';

export function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [range, setRange] = useState('7d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    try {
      setError('');
      const res = await api.get('/analytics/summary');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) return <LoadingSpinner label="Crunching your progress analytics..." />;

  if (error) {
    return (
      <Card className="p-6 flex items-center gap-3 text-rose-600 dark:text-rose-400">
        <AlertCircle className="w-5 h-5" />
        <span className="flex-1 text-sm">{error}</span>
        <Button variant="outline" size="sm" onClick={loadAnalytics}>
          Retry
        </Button>
      </Card>
    );
  }

  const kpis = data?.kpis || {};
  const trendData = range === '7d' ? data?.weeklyStudyTrend || [] : data?.monthlyStudyTrend || [];
  const taskDist = (data?.taskDistribution || []).filter((d) => d.value > 0);
  const subjectProgress = data?.subjectProgress || [];
  const quizTrend = data?.quizTrend || [];
  const fm = kpis.flashcardMastery || { total: 0, known: 0, need_revision: 0, learning: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            Progress Analytics
          </h2>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
            Track study time trends, task completion, subject progress, and quiz mastery.
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-[#F2ECE4] dark:bg-[#111827] border border-[#E7E2DA] dark:border-[#1E293B] p-1 w-fit">
          {[
            { id: '7d', label: 'Last 7 Days' },
            { id: '30d', label: 'Last 30 Days' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                range === opt.id
                  ? 'bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-[#64748B]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'Total Focus Time',
            value: formatMinutes(kpis.totalFocusMinutes || 0),
            icon: Clock,
            color: 'text-[#3B82F6] bg-[#EFF6FF] dark:bg-blue-950/60',
          },
          {
            label: 'Focus Sessions',
            value: kpis.totalSessions || 0,
            icon: Target,
            color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300',
          },
          {
            label: 'Tasks Completed',
            value: `${kpis.completedTasks || 0}/${kpis.totalTasks || 0}`,
            icon: CheckCircle2,
            color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300',
          },
          {
            label: 'Avg Quiz Score',
            value:
              kpis.avgQuizScore !== null && kpis.avgQuizScore !== undefined
                ? `${kpis.avgQuizScore}%`
                : '—',
            icon: Trophy,
            color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300',
          },
          {
            label: 'Cards Mastered',
            value: `${fm.known}/${fm.total}`,
            icon: Layers,
            color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-300',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                  {item.value}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">{item.label}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Study Time Trend Area Chart */}
        <Card className="p-6">
          <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Study Time Trend
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-4">
            Daily focused minutes ({range === '7d' ? 'last 7 days' : 'last 30 days'})
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="studyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#60A5FA" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#60A5FA" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E2DA" className="dark:opacity-15" />
                <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} unit="m" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E7E2DA',
                    backgroundColor: '#FFFFFF',
                    color: '#0F172A',
                    fontSize: '12px',
                  }}
                  formatter={(val) => [`${val} min`, 'Focused']}
                />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  stroke="#3B82F6"
                  strokeWidth={2.5}
                  fill="url(#studyGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Task Completion Pie */}
        <Card className="p-6">
          <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Task Completion Breakdown
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-4">
            Status distribution across all planned tasks and exams
          </p>
          {taskDist.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No tasks yet"
              description="Add tasks in the Study Planner to see your completion breakdown."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={taskDist}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {taskDist.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E7E2DA',
                    backgroundColor: '#FFFFFF',
                    color: '#0F172A',
                    fontSize: '12px',
                  }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Subject-wise Progress Bar Chart */}
        <Card className="p-6">
          <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Subject-Wise Study Hours
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-4">
            Hours logged vs. weekly target per subject
          </p>
          {subjectProgress.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No subjects tracked"
              description="Create subjects in Study Planner and tag Pomodoro sessions to compare progress."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectProgress} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E2DA" className="dark:opacity-15" />
                  <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} unit="h" />
                  <Tooltip
                    contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E7E2DA',
                    backgroundColor: '#FFFFFF',
                    color: '#0F172A',
                    fontSize: '12px',
                  }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="hoursStudied" name="Studied (hrs)" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="targetHours" name="Target (hrs)" fill="#E7E2DA" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Quiz Score Over Time Line Chart */}
        <Card className="p-6">
          <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
            Quiz Performance Over Time
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-4">
            Accuracy percentage across recent quiz attempts
          </p>
          {quizTrend.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="No quiz attempts yet"
              description="Complete an AI-generated quiz to monitor your retention curve."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={quizTrend} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E2DA" className="dark:opacity-15" />
                  <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E7E2DA',
                    backgroundColor: '#FFFFFF',
                    color: '#0F172A',
                    fontSize: '12px',
                  }}
                    formatter={(val) => [`${val}%`, 'Score']}
                  />
                  <Line
                    type="monotone"
                    dataKey="scorePct"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#10B981' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
