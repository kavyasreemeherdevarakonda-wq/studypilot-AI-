import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

function toLocalDateStr(dateInput) {
  const d = new Date(dateInput);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getLastNDays(n) {
  const days = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    days.push({
      date: toLocalDateStr(d),
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      shortDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    });
  }
  return days;
}

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const todayStr = toLocalDateStr(new Date());

    const [profileRes, subjectsRes, tasksRes, sessionsRes, attemptsRes, materialsRes, decksRes] =
      await Promise.all([
        req.supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        req.supabase.from('subjects').select('*').eq('user_id', userId),
        req.supabase
          .from('study_tasks')
          .select('*, subjects(id, name, color_hex)')
          .eq('user_id', userId)
          .order('due_date', { ascending: true }),
        req.supabase
          .from('study_sessions')
          .select('*, subjects(id, name, color_hex)')
          .eq('user_id', userId)
          .order('completed_at', { ascending: true }),
        req.supabase
          .from('quiz_attempts')
          .select('*, quizzes(id, title, subject_id)')
          .eq('user_id', userId)
          .order('completed_at', { ascending: true }),
        req.supabase
          .from('study_materials')
          .select('id, title, file_name, file_type, file_size_bytes, created_at, subjects(id, name, color_hex)')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(5),
        req.supabase
          .from('flashcards')
          .select('id, status')
          .eq('user_id', userId),
      ]);

    const profile = profileRes.data || { daily_study_goal_minutes: 120, current_streak: 0 };
    const subjects = subjectsRes.data || [];
    const tasks = tasksRes.data || [];
    const sessions = sessionsRes.data || [];
    const focusSessions = sessions.filter((s) => s.session_type === 'focus');
    const attempts = attemptsRes.data || [];
    const recentMaterials = materialsRes.data || [];
    const flashcards = decksRes.data || [];

    // Today's study minutes & goal completion
    const todayMinutes = focusSessions
      .filter((s) => toLocalDateStr(s.completed_at) === todayStr)
      .reduce((acc, s) => acc + (s.duration_minutes || 0), 0);

    const dailyGoalMinutes = profile.daily_study_goal_minutes || 120;
    const goalCompletionPct = Math.min(100, Math.round((todayMinutes / dailyGoalMinutes) * 100));

    // Total stats
    const totalFocusMinutes = focusSessions.reduce((acc, s) => acc + (s.duration_minutes || 0), 0);
    const totalSessions = focusSessions.length;

    // 7-day trend
    const last7 = getLastNDays(7);
    const minutesByDate = new Map();
    const sessionsByDate = new Map();
    for (const s of focusSessions) {
      const ds = toLocalDateStr(s.completed_at);
      minutesByDate.set(ds, (minutesByDate.get(ds) || 0) + s.duration_minutes);
      sessionsByDate.set(ds, (sessionsByDate.get(ds) || 0) + 1);
    }

    const weeklyStudyTrend = last7.map((d) => ({
      date: d.date,
      label: d.label,
      shortDate: d.shortDate,
      minutes: minutesByDate.get(d.date) || 0,
      sessions: sessionsByDate.get(d.date) || 0,
    }));

    const weeklyMinutes = weeklyStudyTrend.reduce((acc, d) => acc + d.minutes, 0);

    // 30-day trend for analytics
    const last30 = getLastNDays(30);
    const monthlyStudyTrend = last30.map((d) => ({
      date: d.date,
      label: d.shortDate,
      minutes: minutesByDate.get(d.date) || 0,
    }));

    // Task breakdown
    const completedTasks = tasks.filter((t) => t.status === 'completed').length;
    const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
    const pendingTasks = tasks.filter((t) => t.status === 'pending').length;

    const todaySchedule = tasks.filter((t) => t.due_date === todayStr);
    const upcomingExams = tasks
      .filter((t) => t.task_type === 'exam' && t.due_date >= todayStr && t.status !== 'completed')
      .slice(0, 5);
    const pendingTasksList = tasks
      .filter((t) => t.status !== 'completed' && t.task_type !== 'exam')
      .slice(0, 6);

    // Subject-wise progress
    const subjectProgress = subjects.map((subj) => {
      const subjTasks = tasks.filter((t) => t.subject_id === subj.id);
      const subjCompleted = subjTasks.filter((t) => t.status === 'completed').length;
      const subjMinutes = focusSessions
        .filter((s) => s.subject_id === subj.id)
        .reduce((acc, s) => acc + s.duration_minutes, 0);
      return {
        id: subj.id,
        name: subj.name,
        color: subj.color_hex,
        hoursStudied: Number((subjMinutes / 60).toFixed(1)),
        minutesStudied: subjMinutes,
        targetHours: Number(subj.target_hours_per_week || 5),
        totalTasks: subjTasks.length,
        completedTasks: subjCompleted,
      };
    });

    // Quiz performance trend
    const quizTrend = attempts.slice(-15).map((a) => ({
      id: a.id,
      title: a.quizzes?.title || 'Quiz',
      date: new Date(a.completed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      scorePct: a.total_questions > 0 ? Math.round((a.score / a.total_questions) * 100) : 0,
      score: a.score,
      total: a.total_questions,
    }));

    const avgQuizScore =
      quizTrend.length > 0
        ? Math.round(quizTrend.reduce((acc, q) => acc + q.scorePct, 0) / quizTrend.length)
        : null;

    // Flashcard mastery
    const knownCards = flashcards.filter((c) => c.status === 'known').length;
    const revisionCards = flashcards.filter((c) => c.status === 'need_revision').length;
    const learningCards = flashcards.filter((c) => c.status === 'learning').length;

    return res.json({
      kpis: {
        todayMinutes,
        dailyGoalMinutes,
        goalCompletionPct,
        weeklyMinutes,
        totalFocusMinutes,
        totalSessions,
        currentStreak: profile.current_streak || 0,
        totalTasks: tasks.length,
        completedTasks,
        pendingTasks: pendingTasks + inProgressTasks,
        avgQuizScore,
        totalQuizAttempts: attempts.length,
        flashcardMastery: {
          total: flashcards.length,
          known: knownCards,
          need_revision: revisionCards,
          learning: learningCards,
        },
      },
      weeklyStudyTrend,
      monthlyStudyTrend,
      taskDistribution: [
        { name: 'Completed', value: completedTasks, color: '#22C55E' },
        { name: 'In Progress', value: inProgressTasks, color: '#3B82F6' },
        { name: 'Pending', value: pendingTasks, color: '#F59E0B' },
      ],
      subjectProgress,
      quizTrend,
      todaySchedule,
      upcomingExams,
      pendingTasksList,
      recentMaterials,
    });
  })
);

export default router;
