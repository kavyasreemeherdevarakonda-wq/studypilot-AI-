import { Router } from 'express';
import multer from 'multer';
import { asyncHandler } from '../middleware/errorHandler.js';
import { extractTextFromFile } from '../lib/pdfParser.js';
import { uuidSchema } from '../schemas/validation.js';

const router = Router();

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'text/plain']);
const ALLOWED_EXTENSIONS = ['.pdf', '.txt'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const lower = (file.originalname || '').toLowerCase();
    const extOk = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype);
    if (!extOk || (!mimeOk && file.mimetype !== 'application/octet-stream')) {
      const err = new Error('Only PDF (.pdf) and plain text (.txt) files up to 10 MB are allowed.');
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  },
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { data, error } = await req.supabase
      .from('study_materials')
      .select('id, user_id, subject_id, title, file_name, file_type, file_size_bytes, storage_path, created_at, subjects(id, name, color_hex)')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return res.json({ materials: data || [] });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);
    const { data, error } = await req.supabase
      .from('study_materials')
      .select('*, subjects(id, name, color_hex)')
      .eq('id', id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Study material not found.' });
    return res.json({ material: data });
  })
);

router.post(
  '/',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'Please attach a PDF or TXT study file.' });
    }

    const subjectId = req.body.subject_id ? uuidSchema.parse(req.body.subject_id) : null;
    if (subjectId) {
      const { data: subj } = await req.supabase
        .from('subjects')
        .select('id')
        .eq('id', subjectId)
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (!subj) return res.status(404).json({ error: 'Selected subject not found.' });
    }

    const { text: extractedText, fileType } = await extractTextFromFile(req.file);

    const safeBaseName = req.file.originalname
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120);
    const title =
      (req.body.title && String(req.body.title).trim().slice(0, 140)) ||
      req.file.originalname.replace(/\.(pdf|txt)$/i, '').replace(/[_-]+/g, ' ').trim() ||
      'Untitled Material';

    // Best-effort upload to Supabase Storage private bucket
    let storagePath = null;
    const candidatePath = `${req.user.id}/${Date.now()}-${safeBaseName}`;
    const contentType = fileType === 'pdf' ? 'application/pdf' : 'text/plain';

    const { error: uploadError } = await req.supabase.storage
      .from('study-materials')
      .upload(candidatePath, req.file.buffer, {
        contentType,
        upsert: false,
      });

    if (!uploadError) {
      storagePath = candidatePath;
    } else {
      console.warn('[StudyPilot Storage] Raw file upload skipped:', uploadError.message);
    }

    const { data, error } = await req.supabase
      .from('study_materials')
      .insert({
        user_id: req.user.id,
        subject_id: subjectId,
        title,
        file_name: req.file.originalname,
        file_type: fileType,
        file_size_bytes: req.file.size,
        extracted_text: extractedText,
        storage_path: storagePath,
      })
      .select('id, user_id, subject_id, title, file_name, file_type, file_size_bytes, storage_path, created_at, subjects(id, name, color_hex)')
      .single();

    if (error) throw error;

    return res.status(201).json({
      material: data,
      extracted_char_count: extractedText.length,
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);

    const { data: existing, error: fetchError } = await req.supabase
      .from('study_materials')
      .select('id, storage_path')
      .eq('id', id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!existing) return res.status(404).json({ error: 'Study material not found.' });

    if (existing.storage_path) {
      await req.supabase.storage.from('study-materials').remove([existing.storage_path]);
    }

    const { error: deleteError } = await req.supabase
      .from('study_materials')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id);

    if (deleteError) throw deleteError;
    return res.json({ deleted: true, id: existing.id });
  })
);

export default router;
