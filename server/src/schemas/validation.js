import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;
const hexColorRegex = /^#[0-9a-fA-F]{6}$/;

export const uuidSchema = z.string().uuid('Must be a valid ID.');

export const explanationLevelEnum = z.enum(['Beginner', 'Intermediate', 'Advanced']);
export const taskTypeEnum = z.enum(['study', 'assignment', 'exam']);
export const taskPriorityEnum = z.enum(['low', 'medium', 'high']);
export const taskStatusEnum = z.enum(['pending', 'in_progress', 'completed']);
export const difficultyEnum = z.enum(['Easy', 'Medium', 'Hard']);
export const questionTypeEnum = z.enum(['mcq', 'true_false', 'mixed']);
export const flashcardStatusEnum = z.enum(['learning', 'known', 'need_revision']);
export const sessionTypeEnum = z.enum(['focus', 'short_break', 'long_break']);

export const profileUpdateSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100).optional(),
    education_level: z.string().trim().min(1).max(60).optional(),
    daily_study_goal_minutes: z.coerce.number().int().min(15).max(720).optional(),
    preferred_level: explanationLevelEnum.optional(),
    theme: z.enum(['light', 'dark']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one profile field to update.',
  });

export const subjectSchema = z.object({
  name: z.string().trim().min(1, 'Subject name is required.').max(60),
  color_hex: z.string().regex(hexColorRegex, 'Color must be a valid hex code (e.g. #3B82F6).').default('#3B82F6'),
  target_hours_per_week: z.coerce.number().min(0.5).max(60).default(5),
});

export const taskSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(120),
  topic: z.string().trim().max(120).optional().nullable(),
  subject_id: z.string().uuid().optional().nullable(),
  task_type: taskTypeEnum.default('study'),
  priority: taskPriorityEnum.default('medium'),
  status: taskStatusEnum.default('pending'),
  due_date: z.string().regex(isoDateRegex, 'Due date must use YYYY-MM-DD format.'),
  scheduled_time: z
    .string()
    .regex(timeRegex, 'Scheduled time must use HH:MM format.')
    .optional()
    .nullable()
    .or(z.literal('')),
  estimated_minutes: z.coerce.number().int().min(5).max(480).default(45),
});

export const taskUpdateSchema = taskSchema.partial();

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).default('New Study Chat'),
  material_id: z.string().uuid().optional().nullable(),
  explanation_level: explanationLevelEnum.default('Intermediate'),
});

export const chatMessageSchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty.').max(4000),
  explanation_level: explanationLevelEnum.default('Intermediate'),
  material_id: z.string().uuid().optional().nullable(),
  include_practice_question: z.boolean().optional().default(false),
});

export const generateNoteSchema = z.object({
  material_id: z.string().uuid('Please select a valid uploaded study material.'),
  subject_id: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(140).optional(),
});

export const updateNoteSchema = z
  .object({
    title: z.string().trim().min(2).max(140).optional(),
    summary: z.string().trim().min(5).max(4000).optional(),
    key_concepts: z.array(z.string().trim().min(1).max(300)).optional(),
    definitions: z
      .array(
        z.object({
          term: z.string().trim().min(1).max(120),
          definition: z.string().trim().min(1).max(1000),
        })
      )
      .optional(),
    structured_notes: z
      .array(
        z.object({
          heading: z.string().trim().min(1).max(160),
          bullets: z.array(z.string().trim().min(1).max(600)),
        })
      )
      .optional(),
    subject_id: z.string().uuid().optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const smartNotesAiOutputSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  key_concepts: z.array(z.string().min(1)).default([]),
  definitions: z
    .array(
      z.object({
        term: z.string().min(1),
        definition: z.string().min(1),
      })
    )
    .default([]),
  structured_notes: z
    .array(
      z.object({
        heading: z.string().min(1),
        bullets: z.array(z.string().min(1)).min(1),
      })
    )
    .default([]),
});

export const generateQuizSchema = z
  .object({
    material_id: z.string().uuid().optional().nullable(),
    subject_id: z.string().uuid().optional().nullable(),
    topic: z.string().trim().min(2, 'Topic must be at least 2 characters.').max(200).optional().nullable(),
    question_count: z.coerce.number().int().min(3).max(20).default(5),
    question_type: questionTypeEnum.default('mcq'),
    difficulty: difficultyEnum.default('Medium'),
  })
  .refine((data) => Boolean(data.material_id || (data.topic && data.topic.length >= 2)), {
    message: 'Select an uploaded study material or enter a custom topic.',
    path: ['topic'],
  });

export const quizAiOutputSchema = z.object({
  title: z.string().min(1),
  questions: z
    .array(
      z.object({
        id: z.string().min(1),
        type: z.enum(['mcq', 'true_false']),
        question: z.string().min(1),
        options: z.array(z.string().min(1)).min(2).max(6),
        correct_answer: z.string().min(1),
        explanation: z.string().min(1),
      })
    )
    .min(1),
});

export const submitQuizAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.string().min(1),
        selected_answer: z.string(),
      })
    )
    .min(1),
});

export const generateFlashcardsSchema = z
  .object({
    material_id: z.string().uuid().optional().nullable(),
    subject_id: z.string().uuid().optional().nullable(),
    topic: z.string().trim().min(2, 'Topic must be at least 2 characters.').max(200).optional().nullable(),
    card_count: z.coerce.number().int().min(4).max(25).default(10),
    deck_title: z.string().trim().min(2, 'Deck title must be at least 2 characters.').max(120),
  })
  .refine((data) => Boolean(data.material_id || (data.topic && data.topic.length >= 2)), {
    message: 'Select an uploaded study material or enter a custom topic.',
    path: ['topic'],
  });

export const flashcardsAiOutputSchema = z.object({
  title: z.string().min(1),
  cards: z
    .array(
      z.object({
        front: z.string().min(1),
        back: z.string().min(1),
      })
    )
    .min(1),
});

export const updateFlashcardStatusSchema = z.object({
  status: flashcardStatusEnum,
});

export const pomodoroSessionSchema = z.object({
  session_type: sessionTypeEnum,
  duration_minutes: z.coerce.number().int().min(1).max(120),
  subject_id: z.string().uuid().optional().nullable(),
  task_id: z.string().uuid().optional().nullable(),
});
