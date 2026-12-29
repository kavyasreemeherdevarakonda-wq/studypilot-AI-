import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { profileUpdateSchema } from '../schemas/validation.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { data, error } = await req.supabase
      .from('profiles')
      .select('*')
      .eq('id', req.user.id)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      // Fallback creation if trigger didn't run (e.g., pre-existing auth user)
      const meta = req.user.user_metadata || {};
      const { data: created, error: createError } = await req.supabase
        .from('profiles')
        .insert({
          id: req.user.id,
          full_name: meta.full_name || req.user.email?.split('@')[0] || 'Student',
          education_level: meta.education_level || 'College',
          daily_study_goal_minutes: Number(meta.daily_study_goal_minutes) || 120,
          preferred_level: ['Beginner', 'Intermediate', 'Advanced'].includes(meta.preferred_level)
            ? meta.preferred_level
            : 'Intermediate',
          theme: 'light',
        })
        .select('*')
        .single();

      if (createError) throw createError;
      return res.json({ profile: created, email: req.user.email });
    }

    return res.json({ profile: data, email: req.user.email });
  })
);

router.patch(
  '/',
  asyncHandler(async (req, res) => {
    const updates = profileUpdateSchema.parse(req.body);

    const { data, error } = await req.supabase
      .from('profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', req.user.id)
      .select('*')
      .single();

    if (error) throw error;
    return res.json({ profile: data });
  })
);

export default router;
