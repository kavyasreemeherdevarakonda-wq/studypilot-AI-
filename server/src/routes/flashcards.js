import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import { generateStructuredJson, truncateMaterialText } from '../lib/gemini.js';
import {
  generateFlashcardsSchema,
  flashcardsAiOutputSchema,
  updateFlashcardStatusSchema,
  uuidSchema,
} from '../schemas/validation.js';

const router = Router();

router.get(
  '/decks',
  asyncHandler(async (req, res) => {
    const { data: decks, error: decksErr } = await req.supabase
      .from('flashcard_decks')
      .select('*, subjects(id, name, color_hex), study_materials(id, title), flashcards(*)')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (decksErr) throw decksErr;

    const normalized = (decks || []).map((d) => ({
      ...d,
      flashcards: (d.flashcards || []).sort(
        (a, b) => new Date(a.created_at) - new Date(b.created_at)
      ),
    }));

    return res.json({ decks: normalized });
  })
);

router.post(
  '/decks',
  aiRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = generateFlashcardsSchema.parse(req.body);

    let sourceDescription = '';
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
      sourceDescription = `STUDY MATERIAL (${material.title}):\n"""\n${truncateMaterialText(
        material.extracted_text
      )}\n"""`;
    } else {
      sourceDescription = `TOPIC: ${parsed.topic}`;
    }

    const prompt = `Generate exactly ${parsed.card_count} concise, high-yield flashcards from the source below.
Keep each \`front\` focused on a single question, term, or concept prompt.
Keep each \`back\` clear, accurate, and easy to scan in a few seconds.

Return ONLY valid JSON matching this schema:
{
  "title": "string",
  "cards": [
    {
      "front": "string",
      "back": "string"
    }
  ]
}

${sourceDescription}`;

    const aiDeck = await generateStructuredJson({
      prompt,
      systemInstruction:
        'You are StudyPilot AI, an expert in active recall and spaced repetition. Create accurate, memorable flashcards strictly in valid JSON.',
      schema: flashcardsAiOutputSchema,
      temperature: 0.4,
    });

    const { data: deck, error: deckErr } = await req.supabase
      .from('flashcard_decks')
      .insert({
        user_id: req.user.id,
        material_id: parsed.material_id || null,
        subject_id: subjectId,
        title: parsed.deck_title || aiDeck.title,
      })
      .select('*, subjects(id, name, color_hex), study_materials(id, title)')
      .single();

    if (deckErr) throw deckErr;

    const cardRows = aiDeck.cards.slice(0, parsed.card_count).map((c) => ({
      deck_id: deck.id,
      user_id: req.user.id,
      front: c.front,
      back: c.back,
      status: 'learning',
    }));

    const { data: cards, error: cardsErr } = await req.supabase
      .from('flashcards')
      .insert(cardRows)
      .select('*');

    if (cardsErr) throw cardsErr;

    return res.status(201).json({
      deck: {
        ...deck,
        flashcards: cards || [],
      },
    });
  })
);

router.delete(
  '/decks/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);
    const { data, error } = await req.supabase
      .from('flashcard_decks')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Flashcard deck not found.' });
    return res.json({ deleted: true, id: data.id });
  })
);

router.patch(
  '/:cardId',
  asyncHandler(async (req, res) => {
    const cardId = uuidSchema.parse(req.params.cardId);
    const parsed = updateFlashcardStatusSchema.parse(req.body);

    const { data, error } = await req.supabase
      .from('flashcards')
      .update({
        status: parsed.status,
        last_reviewed_at: new Date().toISOString(),
      })
      .eq('id', cardId)
      .eq('user_id', req.user.id)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Flashcard not found.' });
    return res.json({ card: data });
  })
);

export default router;
