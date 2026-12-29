import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  BookMarked,
  Calendar,
  ListChecks,
  Trash2,
  Edit3,
  CheckCircle2,
  Circle,
  ChevronLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { api } from '../lib/apiClient';
import { useToast } from '../context/ToastContext';
import { SUBJECT_COLORS, getTodayIso, subjectSchema, taskSchema } from '../lib/validators';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingSpinner,
  Modal,
  Select,
} from '../components/ui';

const DEFAULT_TASK = {
  title: '',
  topic: '',
  subject_id: '',
  task_type: 'study',
  priority: 'medium',
  status: 'pending',
  due_date: getTodayIso(),
  scheduled_time: '',
  estimated_minutes: 45,
};

export function PlannerPage() {
  const toast = useToast();
  const [subjects, setSubjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState('daily'); // 'daily' | 'calendar'
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Modals
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [subjectForm, setSubjectForm] = useState({
    name: '',
    color_hex: SUBJECT_COLORS[0],
    target_hours_per_week: 5,
  });
  const [subjectErrors, setSubjectErrors] = useState({});
  const [savingSubject, setSavingSubject] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState(DEFAULT_TASK);
  const [taskErrors, setTaskErrors] = useState({});
  const [savingTask, setSavingTask] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'task' | 'subject', item }
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [subjRes, taskRes] = await Promise.all([api.get('/subjects'), api.get('/tasks')]);
      setSubjects(subjRes.subjects || []);
      setTasks(taskRes.tasks || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSubject = async (e) => {
    e.preventDefault();
    setSubjectErrors({});
    const parsed = subjectSchema.safeParse(subjectForm);
    if (!parsed.success) {
      const fe = {};
      parsed.error.issues.forEach((i) => (fe[i.path[0]] = i.message));
      setSubjectErrors(fe);
      return;
    }
    setSavingSubject(true);
    try {
      await api.post('/subjects', parsed.data);
      toast.success('Subject added!');
      setSubjectForm({ name: '', color_hex: SUBJECT_COLORS[0], target_hours_per_week: 5 });
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSubject(false);
    }
  };

  const openCreateTask = (presetDate) => {
    setEditingTask(null);
    setTaskErrors({});
    setTaskForm({
      ...DEFAULT_TASK,
      due_date: presetDate || selectedDate || getTodayIso(),
    });
    setTaskModalOpen(true);
  };

  const openEditTask = (task) => {
    setEditingTask(task);
    setTaskErrors({});
    setTaskForm({
      title: task.title,
      topic: task.topic || '',
      subject_id: task.subject_id || '',
      task_type: task.task_type,
      priority: task.priority,
      status: task.status,
      due_date: task.due_date,
      scheduled_time: task.scheduled_time ? task.scheduled_time.slice(0, 5) : '',
      estimated_minutes: task.estimated_minutes || 45,
    });
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    setTaskErrors({});
    const parsed = taskSchema.safeParse({
      ...taskForm,
      subject_id: taskForm.subject_id || null,
      topic: taskForm.topic || null,
      scheduled_time: taskForm.scheduled_time || null,
    });
    if (!parsed.success) {
      const fe = {};
      parsed.error.issues.forEach((i) => (fe[i.path[0]] = i.message));
      setTaskErrors(fe);
      return;
    }

    setSavingTask(true);
    try {
      if (editingTask) {
        await api.patch(`/tasks/${editingTask.id}`, parsed.data);
        toast.success('Task updated.');
      } else {
        await api.post('/tasks', parsed.data);
        toast.success('Task created.');
      }
      setTaskModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingTask(false);
    }
  };

  const toggleTaskStatus = async (task) => {
    const next = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await api.patch(`/tasks/${task.id}`, { status: next });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: next } : t)));
      toast.success(next === 'completed' ? 'Task completed!' : 'Task reopened.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'task') {
        await api.delete(`/tasks/${deleteTarget.item.id}`);
        toast.success('Task deleted.');
      } else {
        await api.delete(`/subjects/${deleteTarget.item.id}`);
        toast.success('Subject removed.');
      }
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (typeFilter !== 'all' && t.task_type !== typeFilter) return false;
      return true;
    });
  }, [tasks, statusFilter, typeFilter]);

  // Calendar grid generation
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        day: d,
        iso,
        tasks: filteredTasks.filter((t) => t.due_date === iso),
      });
    }
    return cells;
  }, [calendarMonth, filteredTasks]);

  const selectedDateTasks = filteredTasks.filter((t) => t.due_date === selectedDate);

  if (loading) return <LoadingSpinner label="Loading your study planner..." />;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
            Study Planner
          </h2>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
            Manage subjects, daily tasks, assignments, and upcoming exam deadlines.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" onClick={() => setSubjectModalOpen(true)}>
            <BookMarked className="w-4 h-4" />
            Subjects ({subjects.length})
          </Button>
          <Button onClick={() => openCreateTask()}>
            <Plus className="w-4 h-4" />
            Add Task / Exam
          </Button>
        </div>
      </div>

      {/* Subject Pills */}
      {subjects.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {subjects.map((subj) => (
            <span
              key={subj.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-[#111827] border border-[#E7E2DA] dark:border-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: subj.color_hex }}
              />
              {subj.name}
            </span>
          ))}
        </div>
      )}

      {/* View Switch & Filters */}
      <Card className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-[#F2ECE4] dark:bg-[#0B1120] p-1 w-fit">
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
              viewMode === 'daily'
                ? 'bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            <ListChecks className="w-4 h-4" />
            Daily View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
              viewMode === 'calendar'
                ? 'bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Calendar View
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-[#E7E2DA] dark:border-[#334155] bg-white dark:bg-[#0B1120] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]"
          >
            <option value="all">All Types</option>
            <option value="study">Study</option>
            <option value="assignment">Assignment</option>
            <option value="exam">Exam</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[#E7E2DA] dark:border-[#334155] bg-white dark:bg-[#0B1120] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </Card>

      {/* Main View Content */}
      {viewMode === 'daily' ? (
        <Card className="p-6">
          {filteredTasks.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title="No tasks match your filters"
              description="Add a study task, assignment, or exam deadline to organize your week."
              action={
                <Button onClick={() => openCreateTask()}>
                  <Plus className="w-4 h-4" />
                  Create First Task
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#E7E2DA] dark:border-[#1E293B] bg-[#FAF8F5]/60 dark:bg-[#0B1120]/60 p-4 hover:border-[#60A5FA]/70 transition"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleTaskStatus(task)}
                      className="mt-0.5 shrink-0"
                      aria-label="Toggle completion"
                    >
                      {task.status === 'completed' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#94A3B8] hover:text-emerald-500 transition" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-bold ${
                          task.status === 'completed'
                            ? 'line-through text-[#94A3B8]'
                            : 'text-[#0F172A] dark:text-[#F8FAFC]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {task.subjects && (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: task.subjects.color_hex }}
                            />
                            {task.subjects.name}
                          </span>
                        )}
                        {task.topic && <span>· {task.topic}</span>}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {task.due_date}
                          {task.scheduled_time ? ` at ${task.scheduled_time.slice(0, 5)}` : ''}
                        </span>
                        <span>· {task.estimated_minutes}m</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <Badge
                      tone={
                        task.task_type === 'exam'
                          ? 'rose'
                          : task.task_type === 'assignment'
                          ? 'purple'
                          : 'blue'
                      }
                    >
                      {task.task_type}
                    </Badge>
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
                    <button
                      type="button"
                      onClick={() => openEditTask(task)}
                      className="p-2 rounded-xl text-[#64748B] hover:bg-white dark:hover:bg-[#1E293B] hover:text-[#3B82F6] transition"
                      aria-label="Edit task"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: 'task', item: task })}
                      className="p-2 rounded-xl text-[#64748B] hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-500 transition"
                      aria-label="Delete task"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <div className="grid xl:grid-cols-3 gap-5">
          <Card className="xl:col-span-2 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h3>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                    )
                  }
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const now = new Date();
                    setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedDate(getTodayIso());
                  }}
                >
                  Today
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    setCalendarMonth(
                      new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                    )
                  }
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8] mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} className="h-20 sm:h-24" />;
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === getTodayIso();
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso)}
                    className={`h-20 sm:h-24 rounded-xl border p-1.5 text-left flex flex-col justify-between transition ${
                      isSelected
                        ? 'border-[#3B82F6] bg-[#EFF6FF] dark:bg-blue-950/50'
                        : 'border-[#E7E2DA] dark:border-[#1E293B] bg-[#FAF8F5]/40 dark:bg-[#0B1120]/40 hover:border-[#60A5FA]/60'
                    }`}
                  >
                    <span
                      className={`text-xs font-bold inline-flex items-center justify-center w-6 h-6 rounded-full ${
                        isToday
                          ? 'bg-[#3B82F6] text-white'
                          : 'text-[#0F172A] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {cell.tasks.slice(0, 3).map((t) => (
                        <span
                          key={t.id}
                          className="w-2 h-2 rounded-full"
                          style={{
                            backgroundColor:
                              t.task_type === 'exam'
                                ? '#EF4444'
                                : t.subjects?.color_hex || '#3B82F6',
                          }}
                          title={t.title}
                        />
                      ))}
                      {cell.tasks.length > 3 && (
                        <span className="text-[10px] font-bold text-[#64748B]">
                          +{cell.tasks.length - 3}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Selected day details */}
          <Card className="p-6 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {selectedDate}
                </h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {selectedDateTasks.length} scheduled item(s)
                </p>
              </div>
              <Button size="sm" onClick={() => openCreateTask(selectedDate)}>
                <Plus className="w-3.5 h-3.5" />
                Add
              </Button>
            </div>

            {selectedDateTasks.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="Nothing on this day"
                description="Click Add to schedule a task or exam deadline for this date."
              />
            ) : (
              <div className="space-y-2.5">
                {selectedDateTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-[#E7E2DA] dark:border-[#1E293B] bg-[#FAF8F5] dark:bg-[#0B1120] p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {t.title}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                        {t.subjects?.name || 'General'} · {t.estimated_minutes}m
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditTask(t)}
                        className="p-1.5 text-[#64748B] hover:text-[#3B82F6]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ type: 'task', item: t })}
                        className="p-1.5 text-[#64748B] hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Subject Manager Modal */}
      <Modal
        open={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        title="Manage Subjects"
        description="Color-code your courses to organize tasks, materials, and analytics."
      >
        <div className="space-y-6">
          <form onSubmit={handleSaveSubject} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <Input
                id="subject-name"
                label="Subject Name"
                placeholder="e.g. Organic Chemistry"
                value={subjectForm.name}
                onChange={(e) => setSubjectForm((p) => ({ ...p, name: e.target.value }))}
                error={subjectErrors.name}
              />
              <Input
                id="subject-hours"
                label="Target Hrs / Week"
                type="number"
                step="0.5"
                min="0.5"
                max="60"
                value={subjectForm.target_hours_per_week}
                onChange={(e) =>
                  setSubjectForm((p) => ({ ...p, target_hours_per_week: e.target.value }))
                }
                error={subjectErrors.target_hours_per_week}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold uppercase tracking-wide text-[#475569] dark:text-[#94A3B8]">
                Color Accent
              </span>
              <div className="flex flex-wrap gap-2">
                {SUBJECT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSubjectForm((p) => ({ ...p, color_hex: hex }))}
                    className={`w-8 h-8 rounded-full transition ring-offset-2 dark:ring-offset-[#111827] ${
                      subjectForm.color_hex === hex ? 'ring-2 ring-[#0F172A] dark:ring-white scale-110' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select color ${hex}`}
                  />
                ))}
              </div>
            </div>

            <Button type="submit" loading={savingSubject} className="w-full">
              <Plus className="w-4 h-4" />
              Add Subject
            </Button>
          </form>

          <div className="border-t border-[#E7E2DA] dark:border-[#1E293B] pt-4 space-y-2">
            {subjects.length === 0 ? (
              <p className="text-sm text-center text-[#64748B] py-3">
                No subjects created yet.
              </p>
            ) : (
              subjects.map((subj) => (
                <div
                  key={subj.id}
                  className="flex items-center justify-between rounded-xl border border-[#E7E2DA] dark:border-[#1E293B] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full"
                      style={{ backgroundColor: subj.color_hex }}
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        {subj.name}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        Target: {subj.target_hours_per_week}h / week
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ type: 'subject', item: subj })}
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    aria-label="Delete subject"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Task Form Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title={editingTask ? 'Edit Study Task' : 'New Study Task or Exam'}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <Input
            id="task-title"
            label="Title"
            placeholder="e.g. Finish Calculus Ch. 4 problems"
            value={taskForm.title}
            onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
            error={taskErrors.title}
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              id="task-topic"
              label="Topic / Chapter (optional)"
              placeholder="e.g. Integration by parts"
              value={taskForm.topic}
              onChange={(e) => setTaskForm((p) => ({ ...p, topic: e.target.value }))}
            />
            <Select
              id="task-subject"
              label="Subject"
              value={taskForm.subject_id}
              onChange={(e) => setTaskForm((p) => ({ ...p, subject_id: e.target.value }))}
            >
              <option value="">General / Unassigned</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <Select
              id="task-type"
              label="Type"
              value={taskForm.task_type}
              onChange={(e) => setTaskForm((p) => ({ ...p, task_type: e.target.value }))}
            >
              <option value="study">Study</option>
              <option value="assignment">Assignment</option>
              <option value="exam">Exam</option>
            </Select>
            <Select
              id="task-priority"
              label="Priority"
              value={taskForm.priority}
              onChange={(e) => setTaskForm((p) => ({ ...p, priority: e.target.value }))}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </Select>
            <Select
              id="task-status"
              label="Status"
              value={taskForm.status}
              onChange={(e) => setTaskForm((p) => ({ ...p, status: e.target.value }))}
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </Select>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <Input
              id="task-date"
              label="Due Date"
              type="date"
              value={taskForm.due_date}
              onChange={(e) => setTaskForm((p) => ({ ...p, due_date: e.target.value }))}
              error={taskErrors.due_date}
            />
            <Input
              id="task-time"
              label="Time (optional)"
              type="time"
              value={taskForm.scheduled_time}
              onChange={(e) => setTaskForm((p) => ({ ...p, scheduled_time: e.target.value }))}
            />
            <Input
              id="task-mins"
              label="Est. Minutes"
              type="number"
              min={5}
              max={480}
              value={taskForm.estimated_minutes}
              onChange={(e) => setTaskForm((p) => ({ ...p, estimated_minutes: e.target.value }))}
              error={taskErrors.estimated_minutes}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingTask}>
              {editingTask ? 'Save Changes' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={deleteTarget?.type === 'subject' ? 'Delete Subject' : 'Delete Task'}
        message={
          deleteTarget?.type === 'subject'
            ? `Delete "${deleteTarget.item.name}"? Linked tasks and materials will remain but become unassigned.`
            : `Are you sure you want to delete "${deleteTarget?.item?.title}"?`
        }
      />
    </div>
  );
}
