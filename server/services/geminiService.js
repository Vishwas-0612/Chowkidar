import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { config } from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const promptsDir = path.resolve(__dirname, '../prompts');

const promptCache = new Map();
let aiClient = null;

function getClient() {
  if (!aiClient) {
    if (!config.geminiApiKey) {
      throw new Error('GEMINI_API_KEY is not configured');
    }
    aiClient = new GoogleGenAI({ apiKey: config.geminiApiKey });
  }
  return aiClient;
}

export function loadSystemPrompt(filename) {
  if (!promptCache.has(filename)) {
    const fullPath = path.join(promptsDir, filename);
    promptCache.set(filename, fs.readFileSync(fullPath, 'utf8').trim());
  }
  return promptCache.get(filename);
}

/**
 * Wraps untrusted STT transcripts and OCR text to isolate data from instructions.
 */
export function wrapUntrustedData(label, text) {
  const safe = String(text || '').replace(/<\/?untrusted_data>/gi, '[tag]');
  return `${label}:\n<untrusted_data>\n${safe}\n</untrusted_data>`;
}

async function generateStructuredJson({ systemPrompt, contents, responseSchema, timeoutMs = 8500 }) {
  const ai = getClient();
  const models = [config.geminiModel, config.geminiFallbackModel].filter(Boolean);
  let lastErr = null;

  for (const model of models) {
    let timer = null;
    try {
      const callPromise = ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: systemPrompt,
          thinkingConfig: { thinkingLevel: 'minimal' },
          maxOutputTokens: 256,
          responseMimeType: 'application/json',
          responseSchema,
        },
      });

      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Gemini timeout (${model})`)), timeoutMs);
      });

      const resp = await Promise.race([callPromise, timeoutPromise]);
      const parsed = JSON.parse(resp.text);
      return { ok: true, model, data: parsed };
    } catch (err) {
      lastErr = err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  throw lastErr || new Error('All Gemini models failed');
}

export async function analyzeScreenshotWithVision(imageBuffer, mimeType = 'image/jpeg') {
  const systemPrompt = loadSystemPrompt('vision.system.txt');
  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      extractedText: { type: Type.STRING },
      uiCues: { type: Type.ARRAY, items: { type: Type.STRING } },
      hasSuspiciousLink: { type: Type.BOOLEAN },
      hasPaymentTrap: { type: Type.BOOLEAN },
    },
    required: ['extractedText', 'uiCues', 'hasSuspiciousLink', 'hasPaymentTrap'],
  };

  const base64Data = imageBuffer.toString('base64');
  const { data } = await generateStructuredJson({
    systemPrompt,
    responseSchema,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType, data: base64Data } },
          { text: 'Analyze this screenshot strictly following the system rules.' },
        ],
      },
    ],
  });
  return data;
}

export async function evaluateModeATurn({
  lang = 'en',
  userTranscript = '',
  advisorySignals = [],
  visionResult = null,
  history = [],
  forceVerdict = false,
  helpHint = false,
}) {
  const systemPrompt = loadSystemPrompt('modeA.system.txt');
  const phaseEnum = forceVerdict ? ['FINAL_VERDICT'] : ['CLARIFY', 'FINAL_VERDICT'];

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      phase: { type: Type.STRING, enum: phaseEnum },
      verdict: { type: Type.STRING, enum: ['SCAM', 'LOOKS_SAFE', 'NOT_SURE', 'HELP'], nullable: true },
      spokenText: { type: Type.STRING },
      reason: { type: Type.STRING, nullable: true },
      nextStep: { type: Type.STRING, nullable: true },
    },
    required: ['phase', 'spokenText'],
  };

  const parts = [
    `Requested language: ${lang}`,
    `forceVerdict: ${forceVerdict}`,
    `helpQueryHint: ${helpHint}`,
    `advisorySignals (advisory only): ${JSON.stringify(advisorySignals)}`,
  ];

  if (history.length > 0) {
    parts.push(
      `Previous turns:\n${history.map((h) => `${h.role}: ${wrapUntrustedData(h.role, h.text)}`).join('\n')}`,
    );
  }
  if (userTranscript) {
    parts.push(wrapUntrustedData('User speech', userTranscript));
  }
  if (visionResult) {
    parts.push(wrapUntrustedData('Screenshot OCR & UI cues', JSON.stringify(visionResult)));
  }

  const { data } = await generateStructuredJson({
    systemPrompt,
    responseSchema,
    contents: parts.join('\n\n'),
  });

  return data;
}

export async function extractModeBSlotWithGemini({ slotName, transcript }) {
  const systemPrompt = loadSystemPrompt('modeBSlotExtractor.system.txt');
  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      value: { type: Type.STRING, nullable: true },
      confidence: { type: Type.STRING, enum: ['HIGH', 'LOW'] },
    },
    required: ['value', 'confidence'],
  };

  const promptBody = [
    `Target slot: ${slotName}`,
    wrapUntrustedData('User speech', transcript),
  ].join('\n\n');

  const { data } = await generateStructuredJson({
    systemPrompt,
    responseSchema,
    contents: promptBody,
  });
  return data;
}

export async function classifyModeCReply({ scammerLine, userReply }) {
  const systemPrompt = loadSystemPrompt('modeCClassifier.system.txt');
  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      classification: { type: Type.STRING, enum: ['REFUSED', 'COMPLIED', 'HESITATED'] },
    },
    required: ['classification'],
  };

  const promptBody = [
    `Scripted caller line: ${scammerLine}`,
    wrapUntrustedData('User reply', userReply),
  ].join('\n\n');

  const { data } = await generateStructuredJson({
    systemPrompt,
    responseSchema,
    contents: promptBody,
  });
  return data;
}