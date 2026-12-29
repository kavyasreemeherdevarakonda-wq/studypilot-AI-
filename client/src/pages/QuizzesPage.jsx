import React, { useCallback, useEffect, useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Play,
  Trash2,
  ArrowRight,
  RotateCcw,
  Trophy,
  HelpCircle,
} from 'lucide-react';
import { api } from '../lib/apiClient';
import { useToast } from '../context/ToastContext';
import { generateQuizSchema } from '../lib/validators';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingSpinner,
  Select,
} from '../components/ui';

export function QuizzesPage() {
  const toast = useToast();

  const [quizzes, setQuizzes] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    sourceMode: 'topic',
    material_id: '',
    topic: '',
    subject_id: '',
    question_count: 5,
    question_type: 'mcq',
    difficulty: 'Medium',
  });
  const [formErrors, setFormErrors] = useState({});
  const [generating, setGenerating] = useState(false);

  // Active Quiz Player State
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [revealed, setRevealed] = useState({});
  const [submittingAttempt, setSubmittingAttempt] = useState(false);
  const [latestResult, setLatestResult] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [quizRes, matRes, subjRes] = await Promise.all([
        api.get('/quizzes'),
        api.get('/materials'),
        api.get('/subjects'),
      ]);
      setQuizzes(quizRes.quizzes || []);
      setAttempts(quizRes.attempts || []);
      setMaterials(matRes.materials || []);
      setSubjects(subjRes.subjects || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setFormErrors({});

    const parsed = generateQuizSchema.safeParse({
      ...form,
      material_id: form.sourceMode === 'material' ? form.material_id : null,
      topic: form.sourceMode === 'topic' ? form.topic : null,
      subject_id: form.subject_id || null,
    });
    if (!parsed.success) {
      const fe = {};
      parsed.error.issues.forEach((i) => (fe[i.path[0]] = i.message));
      setFormErrors(fe);
      return;
    }

    setGenerating(true);
    try {
      const res = await api.post('/quizzes', {
        material_id: parsed.data.material_id,
        topic: parsed.data.topic,
        subject_id: parsed.data.subject_id,
        question_count: parsed.data.question_count,
        question_type: parsed.data.question_type,
        difficulty: parsed.data.difficulty,
      });
      toast.success('Quiz generated with Gemini AI!');
      setQuizzes((prev) => [res.quiz, ...prev]);
      startQuiz(res.quiz);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const startQuiz = (quiz) => {
    setActiveQuiz(quiz);
    setCurrentIdx(0);
    setSelectedAnswers({});
    setRevealed({});
    setLatestResult(null);
  };

  const handleSelectOption = (questionId, option) => {
    if (revealed[questionId]) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: option }));
    setRevealed((prev) => ({ ...prev, [questionId]: true }));
  };

  const handleSubmitAttempt = async () => {
    if (!activeQuiz) return;
    setSubmittingAttempt(true);
    try {
      const answersPayload = activeQuiz.questions.map((q) => ({
        question_id: q.id,
        selected_answer: selectedAnswers[q.id] || '',
      }));
      const res = await api.post(`/quizzes/${activeQuiz.id}/attempts`, {
        answers: answersPayload,
      });
      setLatestResult(res.attempt);
      setAttempts((prev) => [res.attempt, ...prev]);
      toast.success(`Quiz complete! You scored ${res.attempt.score}/${res.attempt.total_questions}.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingAttempt(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/quizzes/${deleteTarget.id}`);
      setQuizzes((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      if (activeQuiz?.id === deleteTarget.id) setActiveQuiz(null);
      toast.success('Quiz deleted.');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading quizzes..." />;

  const currentQuestion = activeQuiz?.questions?.[currentIdx];
  const answeredCount = activeQuiz
    ? activeQuiz.questions.filter((q) => Boolean(selectedAnswers[q.id])).length
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
          AI Quiz Generator
        </h2>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
          Generate MCQ and True/False practice quizzes from uploaded materials or any topic.
        </p>
      </div>

      {/* Active Quiz Runner OR Results */}
      {activeQuiz && latestResult ? (
        <Card className="p-6 sm:p-8 space-y-6 max-w-3xl mx-auto">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center mx-auto">
              <Trophy className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
              {latestResult.score} / {latestResult.total_questions} Correct
            </h3>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
              Score:{' '}
              <strong className="text-[#3B82F6]">
                {Math.round((latestResult.score / latestResult.total_questions) * 100)}%
              </strong>{' '}
              on {activeQuiz.title}
            </p>
          </div>

          <div className="space-y-3">
            {activeQuiz.questions.map((q, idx) => {
              const userAns = selectedAnswers[q.id] || 'No answer';
              const isRight =
                userAns.trim().toLowerCase() === String(q.correct_answer).trim().toLowerCase();
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 space-y-2 ${
                    isRight
                      ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-rose-200 dark:border-rose-800/70 bg-rose-50/40 dark:bg-rose-950/20'
                  }`}
                >
                  <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {idx + 1}. {q.question}
                  </p>
                  <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                    Your answer: <strong>{userAns}</strong> · Correct answer:{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {q.correct_answer}
                    </strong>
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{q.explanation}</p>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={() => setActiveQuiz(null)}>
              Back to Quizzes
            </Button>
            <Button onClick={() => startQuiz(activeQuiz)}>
              <RotateCcw className="w-4 h-4" />
              Retake Quiz
            </Button>
          </div>
        </Card>
      ) : activeQuiz && currentQuestion ? (
        <Card className="p-6 sm:p-8 space-y-6 max-w-3xl mx-auto">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                {activeQuiz.title}
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Question {currentIdx + 1} of {activeQuiz.questions.length} · {activeQuiz.difficulty}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setActiveQuiz(null)}>
              Exit
            </Button>
          </div>

          {/* Progress Bar */}
          <div className="h-2 w-full rounded-full bg-[#F2ECE4] dark:bg-[#1E293B] overflow-hidden">
            <div
              className="h-full bg-[#3B82F6] dark:bg-[#60A5FA] transition-all duration-300"
              style={{ width: `${((currentIdx + 1) / activeQuiz.questions.length) * 100}%` }}
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge tone="blue">{currentQuestion.type === 'true_false' ? 'True / False' : 'MCQ'}</Badge>
            </div>
            <p className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
              {currentQuestion.question}
            </p>

            <div className="space-y-2.5">
              {currentQuestion.options.map((option) => {
                const isRevealed = Boolean(revealed[currentQuestion.id]);
                const isSelected = selectedAnswers[currentQuestion.id] === option;
                const isCorrect =
                  option.trim().toLowerCase() ===
                  String(currentQuestion.correct_answer).trim().toLowerCase();

                let style =
                  'border-[#E7E2DA] dark:border-[#334155] bg-white dark:bg-[#0B1120] hover:border-[#60A5FA]';
                if (isRevealed) {
                  if (isCorrect) {
                    style =
                      'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                  } else if (isSelected && !isCorrect) {
                    style =
                      'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200';
                  }
                }

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleSelectOption(currentQuestion.id, option)}
                    className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-3 transition ${style}`}
                  >
                    <span className="text-sm font-medium">{option}</span>
                    {isRevealed && isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
                    {isRevealed && isSelected && !isCorrect && (
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {revealed[currentQuestion.id] && (
              <div className="rounded-2xl bg-[#EFF6FF] dark:bg-blue-950/35 border border-[#BFDBFE] dark:border-blue-900/60 p-4 text-sm text-[#1E293B] dark:text-[#E2E8F0]">
                <strong className="text-[#1D4ED8] dark:text-[#93C5FD]">Explanation: </strong>
                {currentQuestion.explanation}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#E7E2DA] dark:border-[#1E293B]">
            <Button
              variant="outline"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            >
              Previous
            </Button>

            {currentIdx < activeQuiz.questions.length - 1 ? (
              <Button onClick={() => setCurrentIdx((i) => i + 1)}>
                Next Question
                <ArrowRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                variant="success"
                loading={submittingAttempt}
                disabled={answeredCount === 0}
                onClick={handleSubmitAttempt}
              >
                Finish & Save Score
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid xl:grid-cols-3 gap-6">
          {/* Generator Form */}
          <Card className="p-6 space-y-5 h-fit">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Create a New Quiz
            </h3>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="grid grid-cols-2 rounded-xl bg-[#F2ECE4] dark:bg-[#0B1120] p-1">
                {[
                  { id: 'topic', label: 'Custom Topic' },
                  { id: 'material', label: 'Uploaded File' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, sourceMode: tab.id }))}
                    className={`py-2 rounded-lg text-xs font-semibold transition ${
                      form.sourceMode === tab.id
                        ? 'bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                        : 'text-[#64748B]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {form.sourceMode === 'topic' ? (
                <Input
                  id="quiz-topic"
                  label="Study Topic"
                  placeholder="e.g. Photosynthesis & Light Reactions"
                  value={form.topic}
                  onChange={(e) => setForm((p) => ({ ...p, topic: e.target.value }))}
                  error={formErrors.topic}
                />
              ) : (
                <Select
                  id="quiz-material"
                  label="Select Material"
                  value={form.material_id}
                  onChange={(e) => setForm((p) => ({ ...p, material_id: e.target.value }))}
                  error={formErrors.material_id}
                >
                  <option value="">Choose uploaded file...</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </Select>
              )}

              <Select
                id="quiz-subject"
                label="Subject (optional)"
                value={form.subject_id}
                onChange={(e) => setForm((p) => ({ ...p, subject_id: e.target.value }))}
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>

              <div className="grid grid-cols-2 gap-3">
                <Select
                  id="quiz-type"
                  label="Question Format"
                  value={form.question_type}
                  onChange={(e) => setForm((p) => ({ ...p, question_type: e.target.value }))}
                >
                  <option value="mcq">MCQ</option>
                  <option value="true_false">True / False</option>
                  <option value="mixed">Mixed</option>
                </Select>
                <Select
                  id="quiz-difficulty"
                  label="Difficulty"
                  value={form.difficulty}
                  onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value }))}
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  <span>QUESTIONS</span>
                  <span className="text-[#3B82F6]">{form.question_count}</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={20}
                  value={form.question_count}
                  onChange={(e) => setForm((p) => ({ ...p, question_count: Number(e.target.value) }))}
                  className="w-full accent-[#3B82F6]"
                />
                <div className="flex justify-between text-[10px] text-[#94A3B8]">
                  <span>3</span>
                  <span>20</span>
                </div>
              </div>

              <Button type="submit" loading={generating} className="w-full" size="lg">
                <Sparkles className="w-4 h-4" />
                {generating ? 'Generating with Gemini...' : 'Generate Quiz'}
              </Button>
            </form>
          </Card>

          {/* Quiz Library & History */}
          <div className="xl:col-span-2 space-y-6">
            <Card className="p-6 space-y-4">
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Your Quizzes ({quizzes.length})
              </h3>
              {quizzes.length === 0 ? (
                <EmptyState
                  icon={HelpCircle}
                  title="No quizzes yet"
                  description="Use the form on the left to generate your first AI-powered practice quiz."
                />
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {quizzes.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-[#E7E2DA] dark:border-[#1E293B] bg-[#FAF8F5]/60 dark:bg-[#0B1120]/60 p-4 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {q.title}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          <Badge tone="blue">{q.questions?.length || 0} Qs</Badge>
                          <Badge
                            tone={
                              q.difficulty === 'Hard'
                                ? 'rose'
                                : q.difficulty === 'Medium'
                                ? 'amber'
                                : 'green'
                            }
                          >
                            {q.difficulty}
                          </Badge>
                          <Badge tone="neutral">{q.question_type.replace('_', '/')}</Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" className="flex-1" onClick={() => startQuiz(q)}>
                          <Play className="w-3.5 h-3.5" />
                          Start Quiz
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setDeleteTarget(q)}
                          aria-label="Delete quiz"
                        >
                          <Trash2 className="w-4 h-4 text-rose-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6 space-y-4">
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Recent Attempt History
              </h3>
              {attempts.length === 0 ? (
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                  Complete a quiz to see your score history here.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-[#64748B] border-b border-[#E7E2DA] dark:border-[#1E293B]">
                      <tr>
                        <th className="py-2.5 pr-4">Quiz</th>
                        <th className="py-2.5 pr-4">Difficulty</th>
                        <th className="py-2.5 pr-4">Score</th>
                        <th className="py-2.5">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E2DA]/60 dark:divide-[#1E293B]">
                      {attempts.map((a) => {
                        const pct =
                          a.total_questions > 0
                            ? Math.round((a.score / a.total_questions) * 100)
                            : 0;
                        return (
                          <tr key={a.id}>
                            <td className="py-3 pr-4 font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                              {a.quizzes?.title || 'Quiz'}
                            </td>
                            <td className="py-3 pr-4">
                              <Badge tone="neutral">{a.quizzes?.difficulty || 'Medium'}</Badge>
                            </td>
                            <td className="py-3 pr-4">
                              <Badge tone={pct >= 80 ? 'green' : pct >= 50 ? 'amber' : 'rose'}>
                                {a.score}/{a.total_questions} ({pct}%)
                              </Badge>
                            </td>
                            <td className="py-3 text-xs text-[#64748B]">
                              {new Date(a.completed_at).toLocaleDateString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Quiz"
        message={`Delete "${deleteTarget?.title}" and its attempt history?`}
      />
    </div>
  );
}
