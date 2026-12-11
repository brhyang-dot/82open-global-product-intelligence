/**
 * Translation warming for recall pages.
 *
 * A recall page exists in six languages. Korean and English are rendered from
 * the source text; ja/zh/es/de come from one cached Gemini call per record that
 * returns all four at once. The pipeline caps this at 20 new records per day
 * (`translation_budget` in Firestore), which keeps the whole week's inflow —
 * 100 to 150 alerts — inside a few hundred calls instead of thousands.
 *
 * Nothing here runs while a page is being rendered: a reader either finds a
 * stored translation or the source text, never a model call.
 */
import { GoogleGenAI, Type } from '@google/genai';
import type { RecallRecord, RecallTranslation } from './types';
import type { UILanguage } from '../../src/types';

const TARGETS: Array<{ code: UILanguage; english: string }> = [
  { code: 'ja', english: 'Japanese' },
  { code: 'zh', english: 'Simplified Chinese' },
  { code: 'es', english: 'Spanish' },
  { code: 'de', english: 'German' },
];

export const DAILY_TRANSLATION_CAP = 20;

function client(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    ja: {
      type: Type.OBJECT,
      properties: { title: { type: Type.STRING }, summary: { type: Type.STRING } },
      required: ['title', 'summary'],
    },
    zh: {
      type: Type.OBJECT,
      properties: { title: { type: Type.STRING }, summary: { type: Type.STRING } },
      required: ['title', 'summary'],
    },
    es: {
      type: Type.OBJECT,
      properties: { title: { type: Type.STRING }, summary: { type: Type.STRING } },
      required: ['title', 'summary'],
    },
    de: {
      type: Type.OBJECT,
      properties: { title: { type: Type.STRING }, summary: { type: Type.STRING } },
      required: ['title', 'summary'],
    },
  },
  required: ['ja', 'zh', 'es', 'de'],
};

const SYSTEM_INSTRUCTION = `You translate public product-safety recall notices for a free reference site.
Rules:
- Translate only what the source says. Never add a cause, a remedy or a legal conclusion that is not in the input.
- Keep every model number, batch number, barcode, standard (EN 1930, REACH, ...) and unit exactly as written.
- The title is one neutral line: product identity + what the alert is about.
- The summary is at most two sentences, in a factual register.
- If the source text is Korean, translate from Korean; otherwise translate from English.`;

export interface TranslationResult {
  translations: Partial<Record<UILanguage, RecallTranslation>>;
  error?: string;
}

/** One model call that fills ja/zh/es/de for a single record. */
export async function translateRecall(record: RecallRecord): Promise<TranslationResult> {
  const ai = client();
  if (!ai) return { translations: {}, error: 'GEMINI_API_KEY_NOT_CONFIGURED' };

  const targets = TARGETS.map((t) => t.english).join(', ');
  const prompt = `Source language: ${record.sourceLanguage === 'ko' ? 'Korean' : 'English'}
Product: ${record.product.name}
Brand: ${record.product.brand || 'not stated'}
Model: ${record.product.model || 'not stated'}
Barcode: ${record.product.barcode || 'not stated'}
Risk: ${record.hazard.riskTypes.join(', ') || 'not stated'}
Title: ${record.title}
Summary: ${record.summary}
Danger (verbatim): ${record.hazard.danger.slice(0, 900)}

Return an object with keys ja, zh, es, de. Each value has "title" and "summary" translated into ${targets} respectively. Keep identifiers unchanged.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    });
    const raw = response.text || '';
    const parsed = JSON.parse(raw) as Record<string, { title?: string; summary?: string }>;
    const generatedAt = new Date().toISOString();
    const translations: Partial<Record<UILanguage, RecallTranslation>> = {};
    for (const target of TARGETS) {
      const value = parsed[target.code];
      if (!value?.title) continue;
      translations[target.code] = {
        title: String(value.title).slice(0, 200),
        summary: String(value.summary || record.summary).slice(0, 700),
        generatedAt,
        reviewStatus: 'unreviewed_ai_draft',
      };
    }
    return { translations };
  } catch (error) {
    return { translations: {}, error: (error as Error).message };
  }
}
