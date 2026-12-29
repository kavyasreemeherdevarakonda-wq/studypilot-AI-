import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { pomodoroSessionSchema } from '../schemas/validation.js';

const router = Router();

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getYesterdayIsoDate() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const { data, error } = await req.supabase
      .from('study_sessions')
      .select('*, subjects(id, name, color_hex), study_tasks(id, title)')
      .eq('user_id', req.user.id)
      .order('completed_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return res.json({ sessions: data || [] });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = pomodoroSessionSchema.parse(req.body);

    if (parsed.subject_id) {
      const { data: subj } = await req.supabase
        .from('subjects')
        .select('id')
        .eq('id', parsed.subject_id)
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (!subj) return res.status(404).json({ error: 'Selected subject not found.' });
    }

    if (parsed.task_id) {
      const { data: task } = await req.supabase
        .from('study_tasks')
        .select('id')
        .eq('id', parsed.task_id)
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (!task) return res.status(404).json({ error: 'Selected task not found.' });
    }

    const { data: session, error } = await req.supabase
      .from('study_sessions')
      .insert({
        user_id: req.user.id,
        subject_id: parsed.subject_id || null,
        task_id: parsed.task_id || null,
        session_type: parsed.session_type,
        duration_minutes: parsed.duration_minutes,
        completed_at: new Date().toISOString(),
      })
      .select('*, subjects(id, name, color_hex), study_tasks(id, title)')
      .single();

    if (error) throw error;

    // Update student streak on completed focus session
    let streak = null;
    if (parsed.session_type === 'focus') {
      const today = getTodayIsoDate();
      const yesterday = getYesterdayIsoDate();

      const { data: profile } = await req.supabase
        .from('profiles')
        .select('current_streak, last_study_date')
        .eq('id', req.user.id)
        .maybeSingle();

      if (profile) {
        let nextStreak = profile.current_streak || 0;
        if (profile.last_study_date === today) {
          nextStreak = Math.max(nextStreak, 1);
        } else if (profile.last_study_date === yesterday) {
          nextStreak = nextStreak + 1;
        } else {
          nextStreak = 1;
        }

        const { data: updatedProfile } = await req.supabase
          .from('profiles')
          .update({
            current_streak: nextStreak,
            last_study_date: today,
            updated_at: new Date().toISOString(),
          })
          .eq('id', req.user.id)
          .select('current_streak, last_study_date')
          .single();

        streak = updatedProfile?.current_streak ?? nextStreak;
      }
    }

    return res.status(201).json({ session, current_streak: streak });
  })
);

export default router;
