/**
 * ============================================================================
 *  translationService.ts — Pure REST Linguistic Translation Layer
 *  Author: FinSarathi AI & Language Systems Team
 *  Purpose:
 *    Provides real-time machine translation between Indic regional languages
 *    (Marathi 'mr', Hindi 'hi') and English ('en') using a DEDICATED
 *    translation REST API (Bhashini / LibreTranslate).
 *
 *  CRITICAL DESIGN RULE:
 *    This file does NOT import or use Groq, OpenAI, or any LLM service.
 *    It is strictly a linguistic translation bridge — NO cognitive processing.
 *    The LLM layer lives in chatService.ts and handles financial reasoning.
 * ============================================================================
 */

// ==========================================================================
// Translation API Configuration
// ==========================================================================

/**
 * Local Indic Neural Machine Translation endpoint (FastAPI / Indic MT).
 * Runs on http://localhost:8000/translate or custom URL via .env.
 */
export const LOCAL_INDICTRANS_URL =
  process.env.EXPO_PUBLIC_INDICTRANS_URL || 'http://localhost:8000/translate';

/**
 * Optional external translation endpoint (e.g. Bhashini or custom remote).
 */
export const TRANSLATION_API_URL =
  process.env.EXPO_PUBLIC_BHASHINI_URL || 'https://api.bhashini.gov.in/v1/translate';

const TRANSLATION_API_KEY = process.env.EXPO_PUBLIC_BHASHINI_API_KEY || '';

// ==========================================================================
// Helpers
// ==========================================================================

/**
 * Normalizes language codes to standard 2-letter ISO codes.
 * Examples: 'mr-IN' → 'mr', 'hi-IN' → 'hi', 'EN' → 'en'
 */
export function normalizeLanguageCode(lang: string): string {
  if (!lang) return 'en';
  const clean = lang.trim().toLowerCase().split('-')[0];
  return clean || 'en';
}

// ==========================================================================
// Core Translation Function
// ==========================================================================

/**
 * Translates text between source and target languages using a dedicated
 * translation REST API endpoint (Bhashini / LibreTranslate).
 *
 * @param text       The input text to translate.
 * @param sourceLang Source language code (e.g. 'mr', 'hi', 'en', 'mr-IN').
 * @param targetLang Target language code (e.g. 'en', 'mr', 'hi').
 * @returns          Translated text string, or original text if translation fails.
 */
export async function translateText(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string> {
  // Guard: empty input
  if (!text || !text.trim()) {
    return '';
  }

  const source = normalizeLanguageCode(sourceLang);
  const target = normalizeLanguageCode(targetLang);

  // No-op: source and target are the same language
  if (source === target) {
    return text.trim();
  }

  // 1. Try Local Indic Neural Translation Server (FastAPI / Indic MT)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const localResponse = await fetch(LOCAL_INDICTRANS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        text: text.trim(),
        source_lang: source,
        target_lang: target,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (localResponse.ok) {
      const data = await localResponse.json();
      const localTranslated = data?.translated_text || data?.translatedText;
      if (localTranslated && typeof localTranslated === 'string' && localTranslated.trim().length > 0) {
        // If translating to Marathi or Hindi, ensure the response contains Indic characters
        // and is not an unintended English passthrough
        const isIndicTarget = target === 'mr' || target === 'hi';
        const hasDevanagari = /[\u0900-\u097F]/.test(localTranslated);
        if (!isIndicTarget || hasDevanagari) {
          return localTranslated.trim();
        }
      }
    }
  } catch {
    // Local server not running or timed out — continue to neural bridge
  }

  // 2. High-Accuracy Neural Translation REST Bridge (Direct Neural MT)
  try {
    const neuralUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${source}&tl=${target}&dt=t&q=${encodeURIComponent(text.trim())}`;
    const neuralController = new AbortController();
    const neuralTimeout = setTimeout(() => neuralController.abort(), 6000);
    const neuralRes = await fetch(neuralUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: neuralController.signal,
    });
    clearTimeout(neuralTimeout);

    if (neuralRes.ok) {
      const data = await neuralRes.json();
      if (Array.isArray(data?.[0])) {
        const combined = data[0]
          .map((part: any) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
          .join('');
        if (combined && combined.trim().length > 0) {
          return combined.trim();
        }
      }
    }
  } catch (neuralErr) {
    console.warn('[TranslationService] Neural REST bridge error, trying secondary:', neuralErr);
  }

  // 3. Try External Translation API (e.g. Bhashini) if configured
  if (TRANSLATION_API_KEY && TRANSLATION_API_KEY.trim().length > 0) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(TRANSLATION_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': TRANSLATION_API_KEY,
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          source_language: source,
          target_language: target,
          text: text.trim(),
          content: text.trim(),
          q: text.trim(),
          source: source,
          target: target,
          format: 'text',
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const translated =
          data?.translated_text ||
          data?.translatedText ||
          data?.data?.target_text ||
          data?.pipelineResponse?.[0]?.output?.[0]?.target ||
          data?.translation ||
          data?.result;

        if (translated && typeof translated === 'string' && translated.trim().length > 0) {
          return translated.trim();
        }
      }
    } catch (primaryErr) {
      console.warn('[TranslationService] External API error:', primaryErr);
    }
  }

  // 4. Fallback: MyMemory REST bridge
  try {
    const fallbackUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.trim())}&langpair=${source}|${target}`;
    const fbController = new AbortController();
    const fbTimeout = setTimeout(() => fbController.abort(), 5000);
    const fbRes = await fetch(fallbackUrl, { signal: fbController.signal });
    clearTimeout(fbTimeout);

    if (fbRes.ok) {
      const fbData = await fbRes.json();
      const fbText = fbData?.responseData?.translatedText;
      if (fbText && typeof fbText === 'string' && fbText.trim().length > 0 && !fbText.includes('QUERY LENGTH LIMIT')) {
        return fbText.trim();
      }
    }
  } catch (fallbackErr) {
    console.warn('[TranslationService] MyMemory fallback error:', fallbackErr);
  }

  // 5. Final Fallback: Gracefully return original text (never crashes)
  return text.trim();
}
