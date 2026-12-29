import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { taskSchema, taskUpdateSchema, uuidSchema } from '../schemas/validation.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { due_date, status, task_type, subject_id, from, to } = req.query;

    let query = req.supabase
      .from('study_tasks')
      .select('*, subjects(id, name, color_hex)')
      .eq('user_id', req.user.id)
      .order('due_date', { ascending: true })
      .order('scheduled_time', { ascending: true, nullsFirst: false });

    if (due_date) query = query.eq('due_date', String(due_date));
    if (status) query = query.eq('status', String(status));
    if (task_type) query = query.eq('task_type', String(task_type));
    if (subject_id) query = query.eq('subject_id', uuidSchema.parse(subject_id));
    if (from) query = query.gte('due_date', String(from));
    if (to) query = query.lte('due_date', String(to));

    const { data, error } = await query;
    if (error) throw error;
    return res.json({ tasks: data || [] });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = taskSchema.parse(req.body);

    if (parsed.subject_id) {
      const { data: subj } = await req.supabase
        .from('subjects')
        .select('id')
        .eq('id', parsed.subject_id)
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (!subj) return res.status(404).json({ error: 'Selected subject not found.' });
    }

    const payload = {
      user_id: req.user.id,
      subject_id: parsed.subject_id || null,
      title: parsed.title,
      topic: parsed.topic || null,
      task_type: parsed.task_type,
      priority: parsed.priority,
      status: parsed.status,
      due_date: parsed.due_date,
      scheduled_time: parsed.scheduled_time || null,
      estimated_minutes: parsed.estimated_minutes,
      completed_at: parsed.status === 'completed' ? new Date().toISOString() : null,
    };

    const { data, error } = await req.supabase
      .from('study_tasks')
      .insert(payload)
      .select('*, subjects(id, name, color_hex)')
      .single();

    if (error) throw error;
    return res.status(201).json({ task: data });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);
    const parsed = taskUpdateSchema.parse(req.body);

    if (parsed.subject_id) {
      const { data: subj } = await req.supabase
        .from('subjects')
        .select('id')
        .eq('id', parsed.subject_id)
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (!subj) return res.status(404).json({ error: 'Selected subject not found.' });
    }

    const updates = { ...parsed };
    if (updates.scheduled_time === '') updates.scheduled_time = null;
    if (updates.status === 'completed') {
      updates.completed_at = new Date().toISOString();
    } else if (updates.status === 'pending' || updates.status === 'in_progress') {
      updates.completed_at = null;
    }

    const { data, error } = await req.supabase
      .from('study_tasks')
      .update(updates)
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('*, subjects(id, name, color_hex)')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Task not found.' });
    return res.json({ task: data });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);

    const { data, error } = await req.supabase
      .from('study_tasks')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Task not found.' });
    return res.json({ deleted: true, id: data.id });
  })
);

export default router;
