-- ============================================================================
-- StudyPilot AI — Migration 001: Initial Schema, RLS Policies, Storage & Seed
-- Target: Supabase Cloud PostgreSQL
-- Safe & idempotent: can be re-run without duplicating tables or policies.
-- ============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. Tables
-- ============================================================================

-- Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  education_level TEXT DEFAULT 'College',
  daily_study_goal_minutes INTEGER NOT NULL DEFAULT 120 CHECK (daily_study_goal_minutes > 0),
  preferred_level TEXT NOT NULL DEFAULT 'Intermediate' CHECK (preferred_level IN ('Beginner', 'Intermediate', 'Advanced')),
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  current_streak INTEGER NOT NULL DEFAULT 0,
  last_study_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Subjects
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#3B82F6',
  target_hours_per_week NUMERIC(5,2) DEFAULT 5.0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Study Tasks & Exam Deadlines
CREATE TABLE IF NOT EXISTS public.study_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  topic TEXT,
  task_type TEXT NOT NULL DEFAULT 'study' CHECK (task_type IN ('study', 'assignment', 'exam')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  due_date DATE NOT NULL,
  scheduled_time TIME,
  estimated_minutes INTEGER DEFAULT 45,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Uploaded Study Materials
CREATE TABLE IF NOT EXISTS public.study_materials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('pdf', 'txt')),
  file_size_bytes INTEGER NOT NULL,
  extracted_text TEXT NOT NULL,
  storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Smart Notes
CREATE TABLE IF NOT EXISTS public.smart_notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  material_id UUID REFERENCES public.study_materials(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  key_concepts JSONB NOT NULL DEFAULT '[]'::jsonb,
  definitions JSONB NOT NULL DEFAULT '[]'::jsonb,
  structured_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- AI Chat Conversations & Messages
CREATE TABLE IF NOT EXISTS public.chat_conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  material_id UUID REFERENCES public.study_materials(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'New Study Chat',
  explanation_level TEXT NOT NULL DEFAULT 'Intermediate',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  explanation_level TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Quizzes & Attempts
CREATE TABLE IF NOT EXISTS public.quizzes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  material_id UUID REFERENCES public.study_materials(id) ON DELETE SET NULL,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  topic TEXT,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'true_false', 'mixed')),
  questions JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  total_questions INTEGER NOT NULL,
  answers JSONB NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Flashcard Decks & Cards
CREATE TABLE IF NOT EXISTS public.flashcard_decks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  material_id UUID REFERENCES public.study_materials(id) ON DELETE SET NULL,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.flashcards (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  deck_id UUID NOT NULL REFERENCES public.flashcard_decks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  front TEXT NOT NULL,
  back TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'learning' CHECK (status IN ('learning', 'known', 'need_revision')),
  last_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Study / Pomodoro Sessions
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  task_id UUID REFERENCES public.study_tasks(id) ON DELETE SET NULL,
  session_type TEXT NOT NULL CHECK (session_type IN ('focus', 'short_break', 'long_break')),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_subjects_user_id ON public.subjects(user_id);
CREATE INDEX IF NOT EXISTS idx_study_tasks_user_due ON public.study_tasks(user_id, due_date);
CREATE INDEX IF NOT EXISTS idx_study_materials_user ON public.study_materials(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_smart_notes_user ON public.smart_notes(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_user ON public.chat_conversations(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON public.chat_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_quizzes_user ON public.quizzes(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON public.quiz_attempts(user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_flashcard_decks_user ON public.flashcard_decks(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_flashcards_deck ON public.flashcards(deck_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user ON public.study_sessions(user_id, completed_at DESC);

-- ============================================================================
-- 3. Auth Trigger (Auto-create Profile on Signup)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    full_name,
    education_level,
    daily_study_goal_minutes,
    preferred_level,
    theme
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Student'),
    COALESCE(NEW.raw_user_meta_data->>'education_level', 'College'),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'daily_study_goal_minutes', '')::integer, 120),
    CASE
      WHEN NEW.raw_user_meta_data->>'preferred_level' IN ('Beginner', 'Intermediate', 'Advanced')
        THEN NEW.raw_user_meta_data->>'preferred_level'
      ELSE 'Intermediate'
    END,
    'light'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 4. Row Level Security (RLS) / Strict Multi-Tenant Isolation
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smart_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_decks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own profile" ON public.profiles;
CREATE POLICY "Users manage own profile" ON public.profiles
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'subjects', 'study_tasks', 'study_materials', 'smart_notes',
    'chat_conversations', 'chat_messages', 'quizzes', 'quiz_attempts',
    'flashcard_decks', 'flashcards', 'study_sessions'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Users manage own %1$s" ON public.%1$s;', tbl);
    EXECUTE format(
      'CREATE POLICY "Users manage own %1$s" ON public.%1$s FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);',
      tbl
    );
  END LOOP;
END $$;

-- Grant API roles proper access (RLS policies still enforce row isolation for authenticated users)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- ============================================================================
-- 5. Private Supabase Storage Bucket for PDF/TXT Materials
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'study-materials',
  'study-materials',
  false,
  10485760,
  ARRAY['application/pdf', 'text/plain']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Users manage own study material files" ON storage.objects;
CREATE POLICY "Users manage own study material files"
  ON storage.objects
  FOR ALL
  USING (
    bucket_id = 'study-materials'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'study-materials'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- 6. Optional Starter Seed Data (Safe & Idempotent)
-- Seeds starter academic records ONLY if at least one user exists in auth.users
-- and that user has no subjects yet. If auth.users is empty, run:
--   npm.cmd run db:seed
-- after creating your first account via /signup.
-- ============================================================================

DO $$
DECLARE
  target_user_id UUID;
  existing_count INTEGER;
  subj_math UUID;
  subj_phys UUID;
  subj_cs UUID;
  subj_hist UUID;
  sample_material UUID;
BEGIN
  SELECT id INTO target_user_id
  FROM auth.users
  ORDER BY created_at ASC
  LIMIT 1;

  IF target_user_id IS NULL THEN
    RAISE NOTICE 'StudyPilot Seed skipped: no auth.users account exists yet. Sign up first, then run npm.cmd run db:seed.';
    RETURN;
  END IF;

  SELECT COUNT(*) INTO existing_count
  FROM public.subjects
  WHERE user_id = target_user_id;

  IF existing_count > 0 THEN
    RAISE NOTICE 'StudyPilot Seed skipped: user % already has % subject(s).', target_user_id, existing_count;
    RETURN;
  END IF;

  -- Ensure profile exists
  INSERT INTO public.profiles (id, full_name, education_level, daily_study_goal_minutes, preferred_level, theme, current_streak, last_study_date)
  VALUES (target_user_id, 'Student', 'College', 120, 'Intermediate', 'light', 3, CURRENT_DATE)
  ON CONFLICT (id) DO UPDATE
    SET current_streak = GREATEST(public.profiles.current_streak, 3),
        last_study_date = COALESCE(public.profiles.last_study_date, CURRENT_DATE);

  -- Starter Subjects
  INSERT INTO public.subjects (user_id, name, color_hex, target_hours_per_week)
  VALUES (target_user_id, 'Calculus & Linear Algebra', '#3B82F6', 6.0)
  RETURNING id INTO subj_math;

  INSERT INTO public.subjects (user_id, name, color_hex, target_hours_per_week)
  VALUES (target_user_id, 'Physics', '#8B5CF6', 5.0)
  RETURNING id INTO subj_phys;

  INSERT INTO public.subjects (user_id, name, color_hex, target_hours_per_week)
  VALUES (target_user_id, 'Computer Science', '#10B981', 7.0)
  RETURNING id INTO subj_cs;

  INSERT INTO public.subjects (user_id, name, color_hex, target_hours_per_week)
  VALUES (target_user_id, 'World History', '#F59E0B', 3.5)
  RETURNING id INTO subj_hist;

  -- Starter Study Tasks & Exam Deadlines
  INSERT INTO public.study_tasks (user_id, subject_id, title, topic, task_type, priority, status, due_date, scheduled_time, estimated_minutes)
  VALUES
    (target_user_id, subj_math, 'Review eigenvalues and eigenvectors', 'Linear Algebra Ch. 5', 'study', 'high', 'pending', CURRENT_DATE, '09:30', 60),
    (target_user_id, subj_cs, 'Implement binary search tree traversal', 'Data Structures', 'assignment', 'high', 'in_progress', CURRENT_DATE, '14:00', 75),
    (target_user_id, subj_phys, 'Practice Newton''s second law problem set', 'Classical Mechanics', 'study', 'medium', 'pending', CURRENT_DATE + 1, '11:00', 45),
    (target_user_id, subj_hist, 'Summarize Industrial Revolution causes', 'Modern Era', 'study', 'low', 'completed', CURRENT_DATE - 1, '16:00', 40),
    (target_user_id, subj_math, 'Calculus Midterm Exam', 'Derivatives & Integrals', 'exam', 'high', 'pending', CURRENT_DATE + 5, '10:00', 120),
    (target_user_id, subj_phys, 'Physics Lab Quiz', 'Kinematics & Forces', 'exam', 'medium', 'pending', CURRENT_DATE + 10, '13:30', 60);

  -- Starter Uploaded Text Material (ready for real Gemini Notes/Quiz/Flashcard generation)
  INSERT INTO public.study_materials (user_id, subject_id, title, file_name, file_type, file_size_bytes, extracted_text)
  VALUES (
    target_user_id,
    subj_phys,
    'Sample Lecture: Newton''s Laws of Motion',
    'newtons-laws-sample.txt',
    'txt',
    825,
    E'Newton''s Laws of Motion describe the relationship between a body and the forces acting upon it.\n\nFirst Law (Inertia): An object at rest remains at rest, and an object in motion continues moving at a constant velocity, unless acted upon by a net external force.\n\nSecond Law (F = ma): The acceleration of an object is directly proportional to the net force acting on it and inversely proportional to its mass. Net force equals mass multiplied by acceleration.\n\nThird Law (Action-Reaction): For every action, there is an equal and opposite reaction. Whenever one object exerts a force on a second object, the second exerts an equal force in the opposite direction on the first.\n\nKey Applications: Free-body diagrams isolate all external forces acting on an object to calculate net force and acceleration accurately.'
  )
  RETURNING id INTO sample_material;

  -- Starter Pomodoro Study Sessions (powers Dashboard & Analytics charts immediately)
  INSERT INTO public.study_sessions (user_id, subject_id, session_type, duration_minutes, completed_at)
  VALUES
    (target_user_id, subj_math, 'focus', 50, NOW() - INTERVAL '4 days'),
    (target_user_id, subj_cs, 'focus', 45, NOW() - INTERVAL '3 days'),
    (target_user_id, subj_phys, 'focus', 25, NOW() - INTERVAL '2 days'),
    (target_user_id, subj_math, 'focus', 35, NOW() - INTERVAL '1 day'),
    (target_user_id, subj_cs, 'focus', 25, NOW() - INTERVAL '1 day'),
    (target_user_id, subj_phys, 'focus', 25, NOW() - INTERVAL '2 hours');

  RAISE NOTICE 'StudyPilot Seed completed successfully for user %.', target_user_id;
END $$;
