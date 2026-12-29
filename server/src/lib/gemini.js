import { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
export const MAX_MATERIAL_CHARS = 60000;

export const isGeminiConfigured = Boolean(process.env.GEMINI_API_KEY);

export const ai = isGeminiConfigured
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

export function requireGemini() {
  if (!ai) {
    const err = new Error(
      'Missing GEMINI_API_KEY in server environment variables. Configure server/.env to enable AI features.'
    );
    err.statusCode = 500;
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }
  return ai;
}

export function truncateMaterialText(text, maxChars = MAX_MATERIAL_CHARS) {
  if (!text) return '';
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n\n[Note: Material content was truncated to ${maxChars.toLocaleString()} characters for optimal analysis.]`;
}

export function parseGeminiJson(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Gemini returned an empty response.');
  }
  let cleaned = rawText.trim();
  // Strip accidental markdown code fences if present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    // Attempt to locate outer JSON object
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Gemini returned malformed JSON that could not be parsed.');
  }
}

export const STUDY_ASSISTANT_SYSTEM_PROMPT = `You are StudyPilot AI, a warm, encouraging, and rigorous personal academic tutor for school and college students. Your goal is to help students genuinely understand concepts, prepare for exams, and retain knowledge.
- Always adapt your vocabulary, analogies, and depth to the requested explanation level:
  * **Beginner**: simple everyday language and intuitive analogies.
  * **Intermediate**: standard academic depth with clear formulas/steps.
  * **Advanced**: rigorous nuance, edge cases, and exam-level synthesis.
- Break complex answers into clear, step-by-step explanations with concrete examples.
- When study material context is provided, ground your answer strictly in that material first and explicitly flag if you are adding supplemental knowledge.
- End longer conceptual answers with 1 brief follow-up question or practice prompt to reinforce active recall.
- Refuse to simply fabricate citations or unverified facts.`;

export async function generateStructuredJson({ prompt, systemInstruction, schema, temperature = 0.4 }) {
  const client = requireGemini();

  const response = await client.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      temperature,
    },
  });

  const text = response?.text ?? '';
  const parsed = parseGeminiJson(text);
  const validated = schema.safeParse(parsed);

  if (!validated.success) {
    const err = new Error('AI response did not match the expected structure. Please try again.');
    err.statusCode = 502;
    err.code = 'AI_SCHEMA_VALIDATION_FAILED';
    err.details = validated.error.flatten();
    throw err;
  }

  return validated.data;
}
