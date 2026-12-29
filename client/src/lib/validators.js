import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const hexColorRegex = /^#[0-9a-fA-F]{6}$/;

export const signupSchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your full name (min 2 characters).').max(100),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  education_level: z.string().trim().min(1).max(60),
  daily_study_goal_minutes: z.coerce.number().int().min(15).max(720),
  preferred_level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  education_level: z.string().trim().min(1).max(60),
  daily_study_goal_minutes: z.coerce.number().int().min(15, 'Minimum goal is 15 mins.').max(720, 'Maximum goal is 720 mins.'),
  preferred_level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  theme: z.enum(['light', 'dark']),
});

export const subjectSchema = z.object({
  name: z.string().trim().min(1, 'Subject name is required.').max(60),
  color_hex: z.string().regex(hexColorRegex, 'Pick a valid hex color.'),
  target_hours_per_week: z.coerce.number().min(0.5).max(60),
});

export const taskSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(120),
  topic: z.string().trim().max(120).optional().nullable(),
  subject_id: z.string().optional().nullable(),
  task_type: z.enum(['study', 'assignment', 'exam']),
  priority: z.enum(['low', 'medium', 'high']),
  status: z.enum(['pending', 'in_progress', 'completed']).default('pending'),
  due_date: z.string().regex(isoDateRegex, 'Select a valid date.'),
  scheduled_time: z.string().optional().nullable(),
  estimated_minutes: z.coerce.number().int().min(5).max(480),
});

export const chatMessageSchema = z.object({
  content: z.string().trim().min(1, 'Please type a question.').max(4000),
  explanation_level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
});

export const generateQuizSchema = z
  .object({
    sourceMode: z.enum(['material', 'topic']),
    material_id: z.string().optional().nullable(),
    topic: z.string().trim().optional().nullable(),
    subject_id: z.string().optional().nullable(),
    question_count: z.coerce.number().int().min(3).max(20),
    question_type: z.enum(['mcq', 'true_false', 'mixed']),
    difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  })
  .superRefine((data, ctx) => {
    if (data.sourceMode === 'material' && !data.material_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['material_id'],
        message: 'Please select an uploaded study material.',
      });
    }
    if (data.sourceMode === 'topic' && (!data.topic || data.topic.length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['topic'],
        message: 'Please enter a topic (at least 2 characters).',
      });
    }
  });

export const generateFlashcardsSchema = z
  .object({
    sourceMode: z.enum(['material', 'topic']),
    material_id: z.string().optional().nullable(),
    topic: z.string().trim().optional().nullable(),
    subject_id: z.string().optional().nullable(),
    card_count: z.coerce.number().int().min(4).max(25),
    deck_title: z.string().trim().min(2, 'Deck title must be at least 2 characters.').max(120),
  })
  .superRefine((data, ctx) => {
    if (data.sourceMode === 'material' && !data.material_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['material_id'],
        message: 'Please select an uploaded study material.',
      });
    }
    if (data.sourceMode === 'topic' && (!data.topic || data.topic.length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['topic'],
        message: 'Please enter a topic (at least 2 characters).',
      });
    }
  });

export const SUBJECT_COLORS = [
  '#3B82F6', // Blue
  '#6366F1', // Indigo
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#8B5CF6', // Violet
  '#06B6D4', // Cyan
  '#EF4444', // Coral
];

export function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMinutes(mins) {
  if (!mins || mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysUntil(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const diff = Math.round((target - today) / (1000 * 60 * 60 * 24));
  return diff;
}
