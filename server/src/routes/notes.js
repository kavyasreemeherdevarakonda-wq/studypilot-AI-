import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import { generateStructuredJson, truncateMaterialText } from '../lib/gemini.js';
import {
  generateNoteSchema,
  updateNoteSchema,
  smartNotesAiOutputSchema,
  uuidSchema,
} from '../schemas/validation.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, subject_id, material_id } = req.query;

    let query = req.supabase
      .from('smart_notes')
      .select('*, subjects(id, name, color_hex), study_materials(id, title, file_name, file_type)')
      .eq('user_id', req.user.id)
      .order('updated_at', { ascending: false });

    if (subject_id) query = query.eq('subject_id', uuidSchema.parse(subject_id));
    if (material_id) query = query.eq('material_id', uuidSchema.parse(material_id));

    const { data, error } = await query;
    if (error) throw error;

    let notes = data || [];
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      notes = notes.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.summary.toLowerCase().includes(q) ||
          (n.key_concepts || []).some((c) => String(c).toLowerCase().includes(q))
      );
    }

    return res.json({ notes });
  })
);

router.post(
  '/',
  aiRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = generateNoteSchema.parse(req.body);

    const { data: material, error: matError } = await req.supabase
      .from('study_materials')
      .select('*')
      .eq('id', parsed.material_id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (matError) throw matError;
    if (!material) return res.status(404).json({ error: 'Uploaded study material not found.' });

    const materialText = truncateMaterialText(material.extracted_text);
    const prompt = `Analyze the following study material and produce crisp, high-yield Smart Notes for a student preparing for exams.

Return ONLY a valid JSON object matching this exact schema:
{
  "title": "string (clear academic title for these notes)",
  "summary": "string (3-5 sentence quick revision summary)",
  "key_concepts": ["string (5-10 core concepts or takeaways)"],
  "definitions": [
    { "term": "string", "definition": "string" }
  ],
  "structured_notes": [
    {
      "heading": "string",
      "bullets": ["string"]
    }
  ]
}

Material Title: ${material.title}
Material Content:
"""
${materialText}
"""`;

    const aiNotes = await generateStructuredJson({
      prompt,
      systemInstruction:
        'You are StudyPilot AI, an expert academic note-taker. Extract only accurate facts grounded in the provided study material. Output strictly valid JSON matching the requested schema.',
      schema: smartNotesAiOutputSchema,
      temperature: 0.3,
    });

    const { data, error } = await req.supabase
      .from('smart_notes')
      .insert({
        user_id: req.user.id,
        material_id: material.id,
        subject_id: parsed.subject_id ?? material.subject_id ?? null,
        title: parsed.title || aiNotes.title,
        summary: aiNotes.summary,
        key_concepts: aiNotes.key_concepts,
        definitions: aiNotes.definitions,
        structured_notes: aiNotes.structured_notes,
      })
      .select('*, subjects(id, name, color_hex), study_materials(id, title, file_name, file_type)')
      .single();

    if (error) throw error;
    return res.status(201).json({ note: data });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);
    const parsed = updateNoteSchema.parse(req.body);

    const { data, error } = await req.supabase
      .from('smart_notes')
      .update({ ...parsed, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('*, subjects(id, name, color_hex), study_materials(id, title, file_name, file_type)')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Smart note not found.' });
    return res.json({ note: data });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);
    const { data, error } = await req.supabase
      .from('smart_notes')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Smart note not found.' });
    return res.json({ deleted: true, id: data.id });
  })
);

export default router;
