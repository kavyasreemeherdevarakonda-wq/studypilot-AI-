import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MIGRATIONS_DIR = path.resolve(__dirname, '../../supabase/migrations');

const REQUIRED_TABLES = [
  'profiles',
  'subjects',
  'study_tasks',
  'study_materials',
  'smart_notes',
  'chat_conversations',
  'chat_messages',
  'quizzes',
  'quiz_attempts',
  'flashcard_decks',
  'flashcards',
  'study_sessions',
];

const args = process.argv.slice(2);
const VERIFY_ONLY = args.includes('--verify-only');
const SEED_MODE = args.includes('--seed');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DATABASE_URL = process.env.DATABASE_URL;
const SUPABASE_ACCESS_TOKEN = process.env.SUPABASE_ACCESS_TOKEN;

function getProjectRef(url) {
  if (!url) return null;
  const match = url.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co/i);
  return match ? match[1] : null;
}

function listMigrationFiles() {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    throw new Error(`Migrations directory not found at ${MIGRATIONS_DIR}`);
  }
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((name) => ({
      name,
      fullPath: path.join(MIGRATIONS_DIR, name),
      sql: fs.readFileSync(path.join(MIGRATIONS_DIR, name), 'utf-8'),
    }));
}

async function applyMigrationsViaPg(migrations) {
  console.log('\n[1/3] Connecting to Supabase PostgreSQL via DATABASE_URL...');
  const client = new pg.Client({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public._studypilot_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const { rows } = await client.query('SELECT name FROM public._studypilot_migrations;');
    const appliedSet = new Set(rows.map((r) => r.name));

    for (const mig of migrations) {
      if (appliedSet.has(mig.name)) {
        console.log(`  - Skipping already applied migration: ${mig.name}`);
        continue;
      }
      console.log(`  - Applying migration: ${mig.name} ...`);
      await client.query('BEGIN');
      try {
        await client.query(mig.sql);
        await client.query(
          'INSERT INTO public._studypilot_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING;',
          [mig.name]
        );
        await client.query('COMMIT');
        console.log(`  ✓ Applied ${mig.name}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Migration ${mig.name} failed and was rolled back: ${err.message}`);
      }
    }
    return true;
  } finally {
    await client.end();
  }
}

async function applyMigrationsViaManagementApi(migrations, projectRef) {
  console.log(`\n[1/3] Applying migrations via Supabase Management API (project: ${projectRef})...`);
  for (const mig of migrations) {
    console.log(`  - Executing ${mig.name}...`);
    const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SUPABASE_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: mig.sql }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Supabase Management API failed for ${mig.name} (${res.status}): ${body}`);
    }
    console.log(`  ✓ Executed ${mig.name}`);
  }
  return true;
}

async function ensureStorageBucket(supabase) {
  console.log('\n[2/3] Ensuring private Storage bucket "study-materials" exists...');
  const { data: buckets, error: listErr } = await supabase.storage.listBuckets();
  if (listErr) {
    console.warn(`  ! Could not list storage buckets: ${listErr.message}`);
    return;
  }

  if (buckets.some((b) => b.id === 'study-materials' || b.name === 'study-materials')) {
    console.log('  ✓ Storage bucket "study-materials" already exists.');
    return;
  }

  const { error: createErr } = await supabase.storage.createBucket('study-materials', {
    public: false,
    fileSizeLimit: 10 * 1024 * 1024,
    allowedMimeTypes: ['application/pdf', 'text/plain'],
  });

  if (createErr) {
    console.warn(`  ! Could not create bucket "study-materials": ${createErr.message}`);
  } else {
    console.log('  ✓ Created private storage bucket "study-materials" (10 MB PDF/TXT limit).');
  }
}

async function verifySchemaWithServiceRole(supabase) {
  console.log('\n[3/3] Verifying tables using SUPABASE_SERVICE_ROLE_KEY...');
  const missing = [];
  for (const table of REQUIRED_TABLES) {
    const { error } = await supabase.from(table).select('id').limit(1);
    if (error) {
      missing.push({ table, reason: error.message });
      console.log(`  ✗ public.${table} — ${error.message}`);
    } else {
      console.log(`  ✓ public.${table}`);
    }
  }
  return missing;
}

async function seedStarterDataWithServiceRole(supabase) {
  console.log('\n[Seed] Checking user account for starter study data...');
  const { data: usersData, error: usersErr } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 10,
  });
  if (usersErr) throw usersErr;

  let targetUser = usersData?.users?.[0] || null;
  const seedEmail = process.env.SEED_USER_EMAIL;
  const seedPassword = process.env.SEED_USER_PASSWORD;

  if (seedEmail) {
    targetUser = usersData?.users?.find((u) => u.email?.toLowerCase() === seedEmail.toLowerCase()) || null;
    if (!targetUser && seedPassword) {
      console.log(`  - Creating demo user ${seedEmail}...`);
      const { data: created, error: createErr } = await supabase.auth.admin.createUser({
        email: seedEmail,
        password: seedPassword,
        email_confirm: true,
        user_metadata: {
          full_name: 'StudyPilot Demo Student',
          education_level: 'College',
          daily_study_goal_minutes: 120,
          preferred_level: 'Intermediate',
        },
      });
      if (createErr) throw createErr;
      targetUser = created.user;
    }
  }

  if (!targetUser) {
    console.log(
      '  ! No auth user found yet. Sign up in the app first (or set SEED_USER_EMAIL & SEED_USER_PASSWORD in server/.env) and re-run: npm.cmd run db:seed'
    );
    return;
  }

  const userId = targetUser.id;
  console.log(`  - Target user: ${targetUser.email || userId}`);

  const { data: existingSubjects } = await supabase
    .from('subjects')
    .select('id')
    .eq('user_id', userId)
    .limit(1);

  if (existingSubjects && existingSubjects.length > 0) {
    console.log('  ✓ User already has subjects — skipping duplicate seed.');
    return;
  }

  await supabase.from('profiles').upsert(
    {
      id: userId,
      full_name: targetUser.user_metadata?.full_name || 'Student',
      education_level: targetUser.user_metadata?.education_level || 'College',
      daily_study_goal_minutes: 120,
      preferred_level: 'Intermediate',
      theme: 'light',
      current_streak: 3,
      last_study_date: new Date().toISOString().slice(0, 10),
    },
    { onConflict: 'id' }
  );

  const { data: subjects, error: subjErr } = await supabase
    .from('subjects')
    .insert([
      { user_id: userId, name: 'Calculus & Linear Algebra', color_hex: '#3B82F6', target_hours_per_week: 6.0 },
      { user_id: userId, name: 'Physics', color_hex: '#8B5CF6', target_hours_per_week: 5.0 },
      { user_id: userId, name: 'Computer Science', color_hex: '#10B981', target_hours_per_week: 7.0 },
      { user_id: userId, name: 'World History', color_hex: '#F59E0B', target_hours_per_week: 3.5 },
    ])
    .select('*');

  if (subjErr) throw subjErr;
  const [math, phys, cs, hist] = subjects;

  const isoOffset = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  await supabase.from('study_tasks').insert([
    {
      user_id: userId,
      subject_id: math.id,
      title: 'Review eigenvalues and eigenvectors',
      topic: 'Linear Algebra Ch. 5',
      task_type: 'study',
      priority: 'high',
      status: 'pending',
      due_date: isoOffset(0),
      scheduled_time: '09:30',
      estimated_minutes: 60,
    },
    {
      user_id: userId,
      subject_id: cs.id,
      title: 'Implement binary search tree traversal',
      topic: 'Data Structures',
      task_type: 'assignment',
      priority: 'high',
      status: 'in_progress',
      due_date: isoOffset(0),
      scheduled_time: '14:00',
      estimated_minutes: 75,
    },
    {
      user_id: userId,
      subject_id: phys.id,
      title: "Practice Newton's second law problem set",
      topic: 'Classical Mechanics',
      task_type: 'study',
      priority: 'medium',
      status: 'pending',
      due_date: isoOffset(1),
      scheduled_time: '11:00',
      estimated_minutes: 45,
    },
    {
      user_id: userId,
      subject_id: hist.id,
      title: 'Summarize Industrial Revolution causes',
      topic: 'Modern Era',
      task_type: 'study',
      priority: 'low',
      status: 'completed',
      due_date: isoOffset(-1),
      scheduled_time: '16:00',
      estimated_minutes: 40,
      completed_at: new Date().toISOString(),
    },
    {
      user_id: userId,
      subject_id: math.id,
      title: 'Calculus Midterm Exam',
      topic: 'Derivatives & Integrals',
      task_type: 'exam',
      priority: 'high',
      status: 'pending',
      due_date: isoOffset(5),
      scheduled_time: '10:00',
      estimated_minutes: 120,
    },
    {
      user_id: userId,
      subject_id: phys.id,
      title: 'Physics Lab Quiz',
      topic: 'Kinematics & Forces',
      task_type: 'exam',
      priority: 'medium',
      status: 'pending',
      due_date: isoOffset(10),
      scheduled_time: '13:30',
      estimated_minutes: 60,
    },
  ]);

  await supabase.from('study_materials').insert({
    user_id: userId,
    subject_id: phys.id,
    title: "Sample Lecture: Newton's Laws of Motion",
    file_name: 'newtons-laws-sample.txt',
    file_type: 'txt',
    file_size_bytes: 825,
    extracted_text: [
      "Newton's Laws of Motion describe the relationship between a body and the forces acting upon it.",
      "First Law (Inertia): An object at rest remains at rest, and an object in motion continues moving at a constant velocity, unless acted upon by a net external force.",
      "Second Law (F = ma): The acceleration of an object is directly proportional to the net force acting on it and inversely proportional to its mass.",
      "Third Law (Action-Reaction): For every action, there is an equal and opposite reaction.",
      "Key Applications: Free-body diagrams isolate all external forces acting on an object to calculate net force and acceleration accurately.",
    ].join('\n\n'),
  });

  const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
  await supabase.from('study_sessions').insert([
    { user_id: userId, subject_id: math.id, session_type: 'focus', duration_minutes: 50, completed_at: hoursAgo(96) },
    { user_id: userId, subject_id: cs.id, session_type: 'focus', duration_minutes: 45, completed_at: hoursAgo(72) },
    { user_id: userId, subject_id: phys.id, session_type: 'focus', duration_minutes: 25, completed_at: hoursAgo(48) },
    { user_id: userId, subject_id: math.id, session_type: 'focus', duration_minutes: 35, completed_at: hoursAgo(24) },
    { user_id: userId, subject_id: cs.id, session_type: 'focus', duration_minutes: 25, completed_at: hoursAgo(20) },
    { user_id: userId, subject_id: phys.id, session_type: 'focus', duration_minutes: 25, completed_at: hoursAgo(2) },
  ]);

  console.log('  ✓ Seeded 4 subjects, 6 tasks/exams, 1 sample material, and 6 focus sessions.');
}

async function main() {
  console.log('======================================================');
  console.log('  StudyPilot AI — Supabase Migration & Seed Runner');
  console.log('======================================================');

  const migrations = listMigrationFiles();
  console.log(`Found ${migrations.length} migration file(s): ${migrations.map((m) => m.name).join(', ')}`);

  if (!VERIFY_ONLY && !SEED_MODE) {
    const projectRef = getProjectRef(SUPABASE_URL);

    if (DATABASE_URL) {
      await applyMigrationsViaPg(migrations);
    } else if (SUPABASE_ACCESS_TOKEN && projectRef) {
      await applyMigrationsViaManagementApi(migrations, projectRef);
    } else {
      console.log('\n[1/3] Raw DDL execution skipped:');
      console.log('  Supabase PostgREST does not allow running CREATE TABLE / RLS DDL');
      console.log('  using only SUPABASE_SERVICE_ROLE_KEY. Choose ONE of these options:');
      console.log('    A) Add DATABASE_URL to server/.env (Supabase → Project Settings → Database)');
      console.log('       and re-run: npm.cmd run db:migrate');
      console.log('    B) Add SUPABASE_ACCESS_TOKEN (Personal Access Token) + SUPABASE_URL to server/.env');
      console.log('       and re-run: npm.cmd run db:migrate');
      console.log('    C) Paste supabase/migrations/001_initial_schema.sql into the Supabase SQL Editor.');
    }
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.warn('\n! SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing in server/.env.');
    console.warn('  Cannot verify tables, create storage bucket, or seed via Service Role Key.');
    process.exit(DATABASE_URL || SUPABASE_ACCESS_TOKEN ? 0 : 1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  await ensureStorageBucket(supabase);
  const missing = await verifySchemaWithServiceRole(supabase);

  if (missing.length > 0) {
    console.log(`\n⚠ ${missing.length} table(s) are not yet available in Supabase.`);
    process.exit(1);
  }

  console.log('\n✓ All 12 StudyPilot AI tables are live and verified!');

  if (SEED_MODE) {
    await seedStarterDataWithServiceRole(supabase);
  } else {
    console.log('\nTip: Run "npm.cmd run db:seed" after signing up to load optional starter data.');
  }
}

main().catch((err) => {
  console.error('\n[Migration Error]', err.message);
  process.exit(1);
});
