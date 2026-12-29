import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { subjectSchema, uuidSchema } from '../schemas/validation.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { data, error } = await req.supabase
      .from('subjects')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return res.json({ subjects: data || [] });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = subjectSchema.parse(req.body);

    const { data, error } = await req.supabase
      .from('subjects')
      .insert({
        user_id: req.user.id,
        name: parsed.name,
        color_hex: parsed.color_hex,
        target_hours_per_week: parsed.target_hours_per_week,
      })
      .select('*')
      .single();

    if (error) throw error;
    return res.status(201).json({ subject: data });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);
    const parsed = subjectSchema.partial().parse(req.body);

    const { data, error } = await req.supabase
      .from('subjects')
      .update(parsed)
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Subject not found.' });
    return res.json({ subject: data });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);

    const { data, error } = await req.supabase
      .from('subjects')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Subject not found.' });
    return res.json({ deleted: true, id: data.id });
  })
);

export default router;
