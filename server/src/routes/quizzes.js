import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import { generateStructuredJson, truncateMaterialText } from '../lib/gemini.js';
import {
  generateQuizSchema,
  quizAiOutputSchema,
  submitQuizAttemptSchema,
  uuidSchema,
} from '../schemas/validation.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [quizzesRes, attemptsRes] = await Promise.all([
      req.supabase
        .from('quizzes')
        .select('*, subjects(id, name, color_hex), study_materials(id, title)')
        .eq('user_id', req.user.id)
        .order('created_at', { ascending: false }),
      req.supabase
        .from('quiz_attempts')
        .select('*, quizzes(id, title, difficulty, question_type, topic)')
        .eq('user_id', req.user.id)
        .order('completed_at', { ascending: false })
        .limit(50),
    ]);

    if (quizzesRes.error) throw quizzesRes.error;
    if (attemptsRes.error) throw attemptsRes.error;

    return res.json({
      quizzes: quizzesRes.data || [],
      attempts: attemptsRes.data || [],
    });
  })
);

router.post(
  '/',
  aiRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = generateQuizSchema.parse(req.body);

    let sourceDescription = '';
    let topicLabel = parsed.topic || null;
    let subjectId = parsed.subject_id || null;

    if (parsed.material_id) {
      const { data: material, error: matErr } = await req.supabase
        .from('study_materials')
        .select('*')
        .eq('id', parsed.material_id)
        .eq('user_id', req.user.id)
        .maybeSingle();

      if (matErr) throw matErr;
      if (!material) return res.status(404).json({ error: 'Selected study material not found.' });

      subjectId = subjectId ?? material.subject_id ?? null;
      topicLabel = topicLabel || material.title;
      sourceDescription = `STUDY MATERIAL (${material.title}):\n"""\n${truncateMaterialText(
        material.extracted_text
      )}\n"""`;
    } else {
      sourceDescription = `TOPIC: ${parsed.topic}`;
    }

    const typeInstruction =
      parsed.question_type === 'mcq'
        ? 'All questions must be multiple-choice (`"type": "mcq"`) with exactly 4 distinct options.'
        : parsed.question_type === 'true_false'
        ? 'All questions must be true/false (`"type": "true_false"`) with options strictly set to `["True", "False"]`.'
        : 'Mix multiple-choice (`"type": "mcq"`, 4 options) and true/false (`"type": "true_false"`, options strictly `["True", "False"]`).';

    const prompt = `Generate exactly ${parsed.question_count} academic quiz questions at **${parsed.difficulty}** difficulty based on the source below.
${typeInstruction}
Every \`correct_answer\` MUST exactly match one of the entries in that question's \`options\` array.
Give each question a unique string \`id\` (e.g. "q1", "q2", ...).
Provide a clear, educational \`explanation\` for why the correct answer is right.

Return ONLY valid JSON matching this schema:
{
  "title": "string",
  "questions": [
    {
      "id": "string",
      "type": "mcq | true_false",
      "question": "string",
      "options": ["string"],
      "correct_answer": "string",
      "explanation": "string"
    }
  ]
}

${sourceDescription}`;

    const aiQuiz = await generateStructuredJson({
      prompt,
      systemInstruction:
        'You are StudyPilot AI, a rigorous exam-question author. Ensure every question is factually accurate, unambiguous, and strictly matches the JSON schema.',
      schema: quizAiOutputSchema,
      temperature: 0.4,
    });

    // Normalize options & guarantee valid correct_answer match
    const normalizedQuestions = aiQuiz.questions.slice(0, parsed.question_count).map((q, idx) => {
      const options =
        q.type === 'true_false' ? ['True', 'False'] : q.options.map((opt) => String(opt).trim());
      let correct = String(q.correct_answer).trim();
      if (!options.includes(correct)) {
        const lowerMatch = options.find((o) => o.toLowerCase() === correct.toLowerCase());
        correct = lowerMatch || options[0];
      }
      return {
        id: q.id || `q${idx + 1}`,
        type: q.type,
        question: q.question,
        options,
        correct_answer: correct,
        explanation: q.explanation,
      };
    });

    const { data, error } = await req.supabase
      .from('quizzes')
      .insert({
        user_id: req.user.id,
        material_id: parsed.material_id || null,
        subject_id: subjectId,
        title: aiQuiz.title,
        topic: topicLabel,
        difficulty: parsed.difficulty,
        question_type: parsed.question_type,
        questions: normalizedQuestions,
      })
      .select('*, subjects(id, name, color_hex), study_materials(id, title)')
      .single();

    if (error) throw error;
    return res.status(201).json({ quiz: data });
  })
);

router.post(
  '/:id/attempts',
  asyncHandler(async (req, res) => {
    const quizId = uuidSchema.parse(req.params.id);
    const parsed = submitQuizAttemptSchema.parse(req.body);

    const { data: quiz, error: quizErr } = await req.supabase
      .from('quizzes')
      .select('*')
      .eq('id', quizId)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (quizErr) throw quizErr;
    if (!quiz) return res.status(404).json({ error: 'Quiz not found.' });

    const answerMap = new Map(parsed.answers.map((a) => [a.question_id, a.selected_answer]));
    const questions = Array.isArray(quiz.questions) ? quiz.questions : [];
    let score = 0;

    const gradedAnswers = questions.map((q) => {
      const selected = answerMap.get(q.id) ?? '';
      const isCorrect =
        selected.trim().toLowerCase() === String(q.correct_answer).trim().toLowerCase();
      if (isCorrect) score += 1;
      return {
        question_id: q.id,
        selected_answer: selected,
        correct_answer: q.correct_answer,
        is_correct: isCorrect,
      };
    });

    const { data: attempt, error: attemptErr } = await req.supabase
      .from('quiz_attempts')
      .insert({
        quiz_id: quiz.id,
        user_id: req.user.id,
        score,
        total_questions: questions.length,
        answers: gradedAnswers,
      })
      .select('*, quizzes(id, title, difficulty, question_type, topic)')
      .single();

    if (attemptErr) throw attemptErr;
    return res.status(201).json({ attempt });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);
    const { data, error } = await req.supabase
      .from('quizzes')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Quiz not found.' });
    return res.json({ deleted: true, id: data.id });
  })
);

export default router;
