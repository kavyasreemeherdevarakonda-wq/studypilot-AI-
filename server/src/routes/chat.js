import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import {
  requireGemini,
  GEMINI_MODEL,
  STUDY_ASSISTANT_SYSTEM_PROMPT,
  truncateMaterialText,
} from '../lib/gemini.js';
import {
  createConversationSchema,
  chatMessageSchema,
  uuidSchema,
} from '../schemas/validation.js';

const router = Router();

router.get(
  '/conversations',
  asyncHandler(async (req, res) => {
    const { data, error } = await req.supabase
      .from('chat_conversations')
      .select('*, study_materials(id, title, file_name, file_type)')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return res.json({ conversations: data || [] });
  })
);

router.post(
  '/conversations',
  asyncHandler(async (req, res) => {
    const parsed = createConversationSchema.parse(req.body);

    if (parsed.material_id) {
      const { data: mat } = await req.supabase
        .from('study_materials')
        .select('id')
        .eq('id', parsed.material_id)
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (!mat) return res.status(404).json({ error: 'Selected study material not found.' });
    }

    const { data, error } = await req.supabase
      .from('chat_conversations')
      .insert({
        user_id: req.user.id,
        material_id: parsed.material_id || null,
        title: parsed.title,
        explanation_level: parsed.explanation_level,
      })
      .select('*, study_materials(id, title, file_name, file_type)')
      .single();

    if (error) throw error;
    return res.status(201).json({ conversation: data });
  })
);

router.delete(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    const id = uuidSchema.parse(req.params.id);

    const { data, error } = await req.supabase
      .from('chat_conversations')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Conversation not found.' });
    return res.json({ deleted: true, id: data.id });
  })
);

router.get(
  '/conversations/:id/messages',
  asyncHandler(async (req, res) => {
    const conversationId = uuidSchema.parse(req.params.id);

    const { data: conv } = await req.supabase
      .from('chat_conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });

    const { data, error } = await req.supabase
      .from('chat_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return res.json({ messages: data || [] });
  })
);

router.post(
  '/conversations/:id/messages',
  aiRateLimiter,
  asyncHandler(async (req, res) => {
    const conversationId = uuidSchema.parse(req.params.id);
    const parsed = chatMessageSchema.parse(req.body);

    const { data: conv, error: convErr } = await req.supabase
      .from('chat_conversations')
      .select('*')
      .eq('id', conversationId)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (convErr) throw convErr;
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });

    // Determine active material grounding
    const activeMaterialId =
      parsed.material_id !== undefined ? parsed.material_id : conv.material_id;

    let materialContextBlock = '';
    if (activeMaterialId) {
      const { data: material } = await req.supabase
        .from('study_materials')
        .select('id, title, extracted_text')
        .eq('id', activeMaterialId)
        .eq('user_id', req.user.id)
        .maybeSingle();

      if (material) {
        materialContextBlock = `\n\n--- ATTACHED STUDY MATERIAL CONTEXT (${material.title}) ---\n${truncateMaterialText(
          material.extracted_text,
          45000
        )}\n--- END STUDY MATERIAL CONTEXT ---`;
      }
    }

    // Fetch existing conversation history (last 16 messages for clean context window)
    const { data: history } = await req.supabase
      .from('chat_messages')
      .select('role, content')
      .eq('conversation_id', conversationId)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: true })
      .limit(16);

    const client = requireGemini();

    // Update conversation title on first message + sync level/material if changed
    const isFirstMessage = !history || history.length === 0;
    const convUpdates = {
      explanation_level: parsed.explanation_level,
      material_id: activeMaterialId || null,
    };
    if (isFirstMessage) {
      convUpdates.title = parsed.content.slice(0, 60) + (parsed.content.length > 60 ? '…' : '');
    }

    // Save user message first
    const { data: userMessage, error: userMsgErr } = await req.supabase
      .from('chat_messages')
      .insert({
        conversation_id: conversationId,
        user_id: req.user.id,
        role: 'user',
        content: parsed.content,
        explanation_level: parsed.explanation_level,
      })
      .select('*')
      .single();

    if (userMsgErr) throw userMsgErr;

    const systemInstruction = `${STUDY_ASSISTANT_SYSTEM_PROMPT}

Current Requested Explanation Level: **${parsed.explanation_level}**${
      parsed.include_practice_question
        ? '\nIMPORTANT: At the end of your response, include a labeled **Practice Question** section with 1 short active-recall question (and its answer tucked clearly underneath as "Hint / Answer").'
        : ''
    }${materialContextBlock}`;

    const contents = [
      ...(history || []).map((msg) => ({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }],
      })),
      {
        role: 'user',
        parts: [{ text: parsed.content }],
      },
    ];

    let assistantReply = '';
    try {
      const response = await client.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction,
          temperature: 0.5,
        },
      });
      assistantReply = response?.text?.trim() || '';
      if (!assistantReply) {
        throw new Error('Gemini returned an empty response.');
      }
    } catch (aiErr) {
      // Remove the saved user message only? Better to keep it and surface clean 502 error so user can retry.
      const err = new Error(
        aiErr?.message?.includes('API key')
          ? 'Gemini API key is invalid or unauthorized. Please verify GEMINI_API_KEY in server/.env.'
          : 'Failed to get a response from Gemini AI. Please try again.'
      );
      err.statusCode = 502;
      err.code = 'GEMINI_CALL_FAILED';
      throw err;
    }

    const { data: assistantMessage, error: asstMsgErr } = await req.supabase
      .from('chat_messages')
      .insert({
        conversation_id: conversationId,
        user_id: req.user.id,
        role: 'assistant',
        content: assistantReply,
        explanation_level: parsed.explanation_level,
      })
      .select('*')
      .single();

    if (asstMsgErr) throw asstMsgErr;

    const { data: updatedConv } = await req.supabase
      .from('chat_conversations')
      .update(convUpdates)
      .eq('id', conversationId)
      .eq('user_id', req.user.id)
      .select('*, study_materials(id, title, file_name, file_type)')
      .single();

    return res.status(201).json({
      userMessage,
      assistantMessage,
      conversation: updatedConv || conv,
    });
  })
);

export default router;
