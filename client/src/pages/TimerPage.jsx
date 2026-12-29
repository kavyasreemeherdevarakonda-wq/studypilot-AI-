import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Settings2,
  CheckCircle2,
  Flame,
  Clock,
  Coffee,
  Brain,
} from 'lucide-react';
import { api } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, Button, Card, EmptyState, Input, Modal, Select } from '../components/ui';

const MODE_LABELS = {
  focus: { label: 'Focus Session', icon: Brain, color: '#3B82F6' },
  short_break: { label: 'Short Break', icon: Coffee, color: '#10B981' },
  long_break: { label: 'Long Break', icon: Coffee, color: '#8B5CF6' },
};

export function TimerPage() {
  const { refreshProfile } = useAuth();
  const toast = useToast();

  const [settings, setSettings] = useState({ focus: 25, short_break: 5, long_break: 15 });
  const [draftSettings, setDraftSettings] = useState({ focus: 25, short_break: 5, long_break: 15 });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [mode, setMode] = useState('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  const [subjects, setSubjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [saving, setSaving] = useState(false);

  const completedRef = useRef(false);

  const loadData = useCallback(async () => {
    try {
      const [subjRes, taskRes, sessRes] = await Promise.all([
        api.get('/subjects'),
        api.get('/tasks'),
        api.get('/sessions?limit=30'),
      ]);
      setSubjects(subjRes.subjects || []);
      setTasks((taskRes.tasks || []).filter((t) => t.status !== 'completed'));
      setSessions(sessRes.sessions || []);
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const logCompletedSession = useCallback(
    async (sessionType, durationMinutes) => {
      setSaving(true);
      try {
        const res = await api.post('/sessions', {
          session_type: sessionType,
          duration_minutes: durationMinutes,
          subject_id: selectedSubjectId || null,
          task_id: selectedTaskId || null,
        });
        toast.success(
          sessionType === 'focus'
            ? `Focus session logged (${durationMinutes}m)! Streak: ${res.current_streak ?? 'updated'}.`
            : `${MODE_LABELS[sessionType].label} completed!`
        );
        await loadData();
        if (sessionType === 'focus') {
          refreshProfile();
        }
      } catch (err) {
        toast.error(err.message);
      } finally {
        setSaving(false);
      }
    },
    [selectedSubjectId, selectedTaskId, toast, loadData, refreshProfile]
  );

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsRunning(false);
          if (!completedRef.current) {
            completedRef.current = true;
            logCompletedSession(mode, settings[mode]);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, mode, settings, logCompletedSession]);

  const switchMode = (nextMode) => {
    setIsRunning(false);
    completedRef.current = false;
    setMode(nextMode);
    setSecondsLeft(settings[nextMode] * 60);
  };

  const handleToggleRun = () => {
    if (secondsLeft === 0) {
      completedRef.current = false;
      setSecondsLeft(settings[mode] * 60);
    }
    setIsRunning((prev) => !prev);
  };

  const handleReset = () => {
    setIsRunning(false);
    completedRef.current = false;
    setSecondsLeft(settings[mode] * 60);
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    const cleaned = {
      focus: Math.min(90, Math.max(5, Number(draftSettings.focus) || 25)),
      short_break: Math.min(30, Math.max(1, Number(draftSettings.short_break) || 5)),
      long_break: Math.min(60, Math.max(5, Number(draftSettings.long_break) || 15)),
    };
    setSettings(cleaned);
    setIsRunning(false);
    completedRef.current = false;
    setSecondsLeft(cleaned[mode] * 60);
    setSettingsOpen(false);
    toast.success('Timer durations updated.');
  };

  const totalSeconds = settings[mode] * 60;
  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progress * circumference;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const activeColor = MODE_LABELS[mode].color;
  const focusCount = sessions.filter((s) => s.session_type === 'focus').length;
  const focusTotalMins = sessions
    .filter((s) => s.session_type === 'focus')
    .reduce((acc, s) => acc + s.duration_minutes, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            Pomodoro Focus Timer
          </h2>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
            Completed focus sessions automatically log to your streak and analytics.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setDraftSettings(settings);
            setSettingsOpen(true);
          }}
        >
          <Settings2 className="w-4 h-4" />
          Customize Durations
        </Button>
      </div>

      <div className="grid xl:grid-cols-3 gap-6">
        {/* Main Timer Display */}
        <Card className="xl:col-span-2 p-6 sm:p-10 flex flex-col items-center gap-7">
          {/* Mode Tabs */}
          <div className="inline-flex rounded-2xl bg-[#F2ECE4] dark:bg-[#0B1120] p-1.5 gap-1">
            {Object.entries(MODE_LABELS).map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                onClick={() => switchMode(key)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                  mode === key
                    ? 'bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A]'
                }`}
              >
                {cfg.label}
              </button>
            ))}
          </div>

          {/* Circular Progress Display */}
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 256 256">
              <circle
                cx="128"
                cy="128"
                r={radius}
                fill="none"
                strokeWidth="12"
                className="stroke-[#F2ECE4] dark:stroke-[#1E293B]"
              />
              <circle
                cx="128"
                cy="128"
                r={radius}
                fill="none"
                strokeWidth="12"
                strokeLinecap="round"
                stroke={activeColor}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xs font-bold uppercase tracking-widest text-[#64748B] dark:text-[#94A3B8]">
                {MODE_LABELS[mode].label}
              </span>
              <span className="text-5xl sm:text-6xl font-extrabold tabular-nums text-[#0F172A] dark:text-[#F8FAFC] mt-1">
                {mins}:{secs}
              </span>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-2">
                {isRunning ? 'Stay focused...' : secondsLeft === 0 ? 'Session done!' : 'Ready'}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" onClick={handleToggleRun} className="min-w-[140px]">
              {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              <span>{isRunning ? 'Pause' : 'Start'}</span>
            </Button>
            <Button variant="outline" size="lg" onClick={handleReset}>
              <RotateCcw className="w-4 h-4" />
              Reset
            </Button>
            <Button
              variant="secondary"
              size="lg"
              loading={saving}
              onClick={() => {
                setIsRunning(false);
                completedRef.current = true;
                logCompletedSession(mode, settings[mode]);
                setSecondsLeft(settings[mode] * 60);
              }}
              title="Log this session manually as completed"
            >
              <CheckCircle2 className="w-4 h-4" />
              Complete & Log
            </Button>
          </div>

          {/* Tagging */}
          <div className="w-full max-w-lg grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#E7E2DA] dark:border-[#1E293B]">
            <Select
              id="timer-subject"
              label="Tag Subject (optional)"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
            >
              <option value="">General Study</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select
              id="timer-task"
              label="Link Task (optional)"
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
            >
              <option value="">None</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </div>
        </Card>

        {/* Focus History */}
        <Card className="p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Focus History
            </h3>
            <Badge tone="blue">{focusTotalMins}m total</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#0B1120] border border-[#E7E2DA] dark:border-[#1E293B] p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                Sessions
              </div>
              <p className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC] mt-1">
                {focusCount}
              </p>
            </div>
            <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#0B1120] border border-[#E7E2DA] dark:border-[#1E293B] p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                <Clock className="w-3.5 h-3.5 text-[#3B82F6]" />
                Focus Mins
              </div>
              <p className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC] mt-1">
                {focusTotalMins}m
              </p>
            </div>
          </div>

          {sessions.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No sessions logged yet"
              description="Complete your first focus block to start building your study log."
            />
          ) : (
            <div className="space-y-2.5 overflow-y-auto max-h-[380px] pr-1">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E7E2DA] dark:border-[#1E293B] p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                      {s.subjects?.name || MODE_LABELS[s.session_type]?.label || s.session_type}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                      {s.study_tasks?.title
                        ? `${s.study_tasks.title} · `
                        : ''}
                      {new Date(s.completed_at).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <Badge tone={s.session_type === 'focus' ? 'blue' : 'green'}>
                    {s.duration_minutes}m
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Timer Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Customize Timer Durations"
        description="Adjust Pomodoro intervals to fit your study rhythm."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <Input
            id="cfg-focus"
            label="Focus Duration (5–90 mins)"
            type="number"
            min={5}
            max={90}
            value={draftSettings.focus}
            onChange={(e) => setDraftSettings((p) => ({ ...p, focus: e.target.value }))}
          />
          <Input
            id="cfg-short"
            label="Short Break (1–30 mins)"
            type="number"
            min={1}
            max={30}
            value={draftSettings.short_break}
            onChange={(e) => setDraftSettings((p) => ({ ...p, short_break: e.target.value }))}
          />
          <Input
            id="cfg-long"
            label="Long Break (5–60 mins)"
            type="number"
            min={5}
            max={60}
            value={draftSettings.long_break}
            onChange={(e) => setDraftSettings((p) => ({ ...p, long_break: e.target.value }))}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Durations</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
