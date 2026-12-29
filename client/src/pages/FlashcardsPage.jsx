import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Layers,
  Trash2,
  RotateCw,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { api } from '../lib/apiClient';
import { useToast } from '../context/ToastContext';
import { generateFlashcardsSchema } from '../lib/validators';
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

export function FlashcardsPage() {
  const toast = useToast();

  const [decks, setDecks] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    sourceMode: 'topic',
    material_id: '',
    topic: '',
    subject_id: '',
    deck_title: '',
    card_count: 10,
  });
  const [formErrors, setFormErrors] = useState({});
  const [generating, setGenerating] = useState(false);

  const [activeDeckId, setActiveDeckId] = useState(null);
  const [revisionOnly, setRevisionOnly] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [updatingCard, setUpdatingCard] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [decksRes, matRes, subjRes] = await Promise.all([
        api.get('/flashcards/decks'),
        api.get('/materials'),
        api.get('/subjects'),
      ]);
      setDecks(decksRes.decks || []);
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

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) || null,
    [decks, activeDeckId]
  );

  const visibleCards = useMemo(() => {
    if (!activeDeck) return [];
    const all = activeDeck.flashcards || [];
    if (!revisionOnly) return all;
    return all.filter((c) => c.status !== 'known');
  }, [activeDeck, revisionOnly]);

  const currentCard = visibleCards[cardIndex] || null;

  const handleGenerate = async (e) => {
    e.preventDefault();
    setFormErrors({});

    const parsed = generateFlashcardsSchema.safeParse({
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
      const res = await api.post('/flashcards/decks', {
        material_id: parsed.data.material_id,
        topic: parsed.data.topic,
        subject_id: parsed.data.subject_id,
        deck_title: parsed.data.deck_title,
        card_count: parsed.data.card_count,
      });
      toast.success('Flashcard deck generated!');
      setDecks((prev) => [res.deck, ...prev]);
      setActiveDeckId(res.deck.id);
      setRevisionOnly(false);
      setCardIndex(0);
      setIsFlipped(false);
      setForm((p) => ({ ...p, deck_title: '', topic: '' }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkCard = async (status) => {
    if (!currentCard || updatingCard) return;
    setUpdatingCard(true);
    try {
      const res = await api.patch(`/flashcards/${currentCard.id}`, { status });
      setDecks((prev) =>
        prev.map((deck) =>
          deck.id === activeDeckId
            ? {
                ...deck,
                flashcards: deck.flashcards.map((c) =>
                  c.id === currentCard.id ? res.card : c
                ),
              }
            : deck
        )
      );
      setIsFlipped(false);
      if (revisionOnly && status === 'known') {
        setCardIndex((idx) => Math.max(0, Math.min(idx, visibleCards.length - 2)));
      } else if (cardIndex < visibleCards.length - 1) {
        setCardIndex((idx) => idx + 1);
      }
      toast.success(status === 'known' ? 'Marked as Known!' : 'Marked for Revision.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingCard(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/flashcards/decks/${deleteTarget.id}`);
      setDecks((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      if (activeDeckId === deleteTarget.id) setActiveDeckId(null);
      toast.success('Deck deleted.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading flashcard decks..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
          Smart Flashcards
        </h2>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
          3D active-recall cards with mastery tracking and dedicated Revision Mode.
        </p>
      </div>

      {activeDeck ? (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Toolbar */}
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {activeDeck.title}
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {activeDeck.flashcards.filter((c) => c.status === 'known').length} /{' '}
                {activeDeck.flashcards.length} mastered
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRevisionOnly((p) => !p);
                  setCardIndex(0);
                  setIsFlipped(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  revisionOnly
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-700 dark:text-amber-300'
                    : 'bg-white dark:bg-[#0B1120] border-[#E7E2DA] dark:border-[#334155] text-[#64748B]'
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                {revisionOnly ? 'Revision Mode ON' : 'Revision Mode'}
              </button>
              <Button variant="outline" size="sm" onClick={() => setActiveDeckId(null)}>
                All Decks
              </Button>
            </div>
          </Card>

          {visibleCards.length === 0 ? (
            <Card className="p-8">
              <EmptyState
                icon={CheckCircle2}
                title="All cards mastered!"
                description="Every card in this deck is marked as Known. Turn off Revision Mode to review them again."
                action={
                  <Button
                    onClick={() => {
                      setRevisionOnly(false);
                      setCardIndex(0);
                    }}
                  >
                    Review Full Deck
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
                <span>
                  Card {cardIndex + 1} of {visibleCards.length}
                </span>
                <Badge
                  tone={
                    currentCard.status === 'known'
                      ? 'green'
                      : currentCard.status === 'need_revision'
                      ? 'amber'
                      : 'blue'
                  }
                >
                  {currentCard.status.replace('_', ' ')}
                </Badge>
              </div>

              {/* 3D Flip Card */}
              <div
                className="flashcard-perspective h-80 sm:h-96 cursor-pointer select-none"
                onClick={() => setIsFlipped((f) => !f)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setIsFlipped((f) => !f);
                  }
                }}
              >
                <div className={`flashcard-inner ${isFlipped ? 'is-flipped' : ''}`}>
                  {/* Front */}
                  <div className="flashcard-face rounded-3xl bg-white dark:bg-[#111827] border-2 border-[#E7E2DA] dark:border-[#1E293B] shadow-card p-8 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#3B82F6] dark:text-[#60A5FA] mb-4">
                      Question / Term
                    </span>
                    <p className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                      {currentCard.front}
                    </p>
                    <span className="mt-8 inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
                      <RotateCw className="w-3.5 h-3.5" />
                      Click card to flip
                    </span>
                  </div>

                  {/* Back */}
                  <div className="flashcard-face flashcard-back rounded-3xl bg-gradient-to-br from-[#EFF6FF] to-white dark:from-[#0F1F3A] dark:to-[#111827] border-2 border-[#60A5FA]/70 shadow-card p-8 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#1D4ED8] dark:text-[#93C5FD] mb-4">
                      Answer / Definition
                    </span>
                    <p className="text-lg sm:text-xl font-medium text-[#0F172A] dark:text-[#F8FAFC] leading-relaxed">
                      {currentCard.back}
                    </p>
                    <span className="mt-8 inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                      <RotateCw className="w-3.5 h-3.5" />
                      Click to flip back
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button
                  variant="outline"
                  disabled={cardIndex === 0}
                  onClick={() => {
                    setCardIndex((i) => Math.max(0, i - 1));
                    setIsFlipped(false);
                  }}
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prev
                </Button>

                <div className="flex items-center gap-2.5">
                  <Button
                    variant="outline"
                    loading={updatingCard}
                    onClick={() => handleMarkCard('need_revision')}
                    className="border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    Need Revision
                  </Button>
                  <Button
                    variant="success"
                    loading={updatingCard}
                    onClick={() => handleMarkCard('known')}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Known
                  </Button>
                </div>

                <Button
                  variant="outline"
                  disabled={cardIndex >= visibleCards.length - 1}
                  onClick={() => {
                    setCardIndex((i) => Math.min(visibleCards.length - 1, i + 1));
                    setIsFlipped(false);
                  }}
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="grid xl:grid-cols-3 gap-6">
          {/* Generator Form */}
          <Card className="p-6 space-y-5 h-fit">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Generate Flashcard Deck
            </h3>
            <form onSubmit={handleGenerate} className="space-y-4">
              <Input
                id="deck-title"
                label="Deck Title"
                placeholder="e.g. Cell Biology Key Terms"
                value={form.deck_title}
                onChange={(e) => setForm((p) => ({ ...p, deck_title: e.target.value }))}
                error={formErrors.deck_title}
              />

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
                  id="deck-topic"
                  label="Topic"
                  placeholder="e.g. Mitosis vs Meiosis"
                  value={form.topic}
                  onChange={(e) => setForm((p) => ({ ...p, topic: e.target.value }))}
                  error={formErrors.topic}
                />
              ) : (
                <Select
                  id="deck-material"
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
                id="deck-subject"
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

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                  <span>CARDS</span>
                  <span className="text-[#3B82F6]">{form.card_count}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={25}
                  value={form.card_count}
                  onChange={(e) => setForm((p) => ({ ...p, card_count: Number(e.target.value) }))}
                  className="w-full accent-[#3B82F6]"
                />
                <div className="flex justify-between text-[10px] text-[#94A3B8]">
                  <span>4</span>
                  <span>25</span>
                </div>
              </div>

              <Button type="submit" loading={generating} className="w-full" size="lg">
                <Sparkles className="w-4 h-4" />
                {generating ? 'Generating Deck...' : 'Generate Flashcards'}
              </Button>
            </form>
          </Card>

          {/* Deck Grid */}
          <Card className="xl:col-span-2 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              Your Decks ({decks.length})
            </h3>
            {decks.length === 0 ? (
              <EmptyState
                icon={Layers}
                title="No flashcard decks yet"
                description="Generate your first deck from a lecture PDF or topic to start drilling with 3D flip cards."
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {decks.map((deck) => {
                  const total = deck.flashcards?.length || 0;
                  const known = deck.flashcards?.filter((c) => c.status === 'known').length || 0;
                  const rev =
                    deck.flashcards?.filter((c) => c.status === 'need_revision').length || 0;
                  const pct = total > 0 ? Math.round((known / total) * 100) : 0;

                  return (
                    <div
                      key={deck.id}
                      className="rounded-2xl border border-[#E7E2DA] dark:border-[#1E293B] bg-[#FAF8F5]/60 dark:bg-[#0B1120]/60 p-4 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                          {deck.title}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge tone="blue">{total} cards</Badge>
                          <Badge tone="green">{known} known</Badge>
                          {rev > 0 && <Badge tone="amber">{rev} review</Badge>}
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#E7E2DA] dark:bg-[#1E293B] overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => {
                            setActiveDeckId(deck.id);
                            setRevisionOnly(false);
                            setCardIndex(0);
                            setIsFlipped(false);
                          }}
                        >
                          Study Deck
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setDeleteTarget(deck)}
                          aria-label="Delete deck"
                        >
                          <Trash2 className="w-4 h-4 text-rose-500" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Flashcard Deck"
        message={`Delete "${deleteTarget?.title}" and all flashcards inside it?`}
      />
    </div>
  );
}
