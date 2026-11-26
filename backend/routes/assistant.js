import express from 'express';
import GovernmentScheme from '../models/GovernmentScheme.js';

const router = express.Router();
const languageNames = {
  en: 'English',
  hi: 'Hindi',
  bn: 'Bengali',
  te: 'Telugu',
  mr: 'Marathi',
  ta: 'Tamil',
  gu: 'Gujarati',
  kn: 'Kannada',
};
const unsupportedKnowledgeMessages = {
  en: 'I could not find a matching scheme in the verified SchemeSphere catalog. Please check the official government portals or ask about PM-KISAN or PM SVANidhi.',
  hi: 'SchemeSphere की सत्यापित सूची में इससे जुड़ी योजना नहीं मिली। कृपया सरकारी पोर्टल देखें या PM-KISAN अथवा PM SVANidhi के बारे में पूछें।',
  te: 'SchemeSphere ధృవీకరించిన జాబితాలో దీనికి సంబంధించిన పథకం లేదు. దయచేసి అధికారిక ప్రభుత్వ పోర్టల్‌ను చూడండి లేదా PM-KISAN లేదా PM SVANidhi గురించి అడగండి.',
};
const stopWords = new Set(['the', 'and', 'for', 'with', 'what', 'how', 'can', 'from', 'about', 'scheme', 'tell', 'me', 'please', 'are', 'is']);

function findRelevantSchemes(schemes, question) {
  const words = question.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 2 && !stopWords.has(word));
  return schemes.filter((scheme) => {
    const searchable = [
      scheme.schemeId,
      scheme.name,
      scheme.category,
      ...(scheme.relevanceKeywords || []),
    ].join(' ').toLowerCase();
    return words.some((word) => searchable.includes(word));
  });
}

router.post('/chat', async (req, res) => {
  const { question, language } = req.body || {};
  if (typeof question !== 'string' || !question.trim() || question.trim().length > 2000) {
    return res.status(400).json({ error: 'Enter a question of 1 to 2,000 characters.' });
  }
  if (typeof language !== 'string' || !Object.hasOwn(languageNames, language)) {
    return res.status(400).json({ error: 'Choose a supported response language.' });
  }
  if (!process.env.AI_API_KEY) {
    return res.status(503).json({
      code: 'AI_NOT_CONFIGURED',
      error: 'AI responses are not configured on this server.',
    });
  }
  if (req.app.locals.mongoReady !== true) {
    return res.status(503).json({
      code: 'SCHEME_DATA_UNAVAILABLE',
      error: 'Verified scheme information is unavailable until the database is connected.',
    });
  }

  const endpoint = process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions';
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  try {
    const schemes = await GovernmentScheme.find()
      .select('schemeId name description benefit maximumAssistance eligibility documents conditions applicationSteps applicationDeadline officialUrl sourceUrl sourceLabel sourceCheckedAt')
      .limit(20)
      .lean();
    const relevantSchemes = findRelevantSchemes(schemes, question.trim());
    if (relevantSchemes.length === 0) {
      return res.json({
        success: true,
        answer: unsupportedKnowledgeMessages[language] || unsupportedKnowledgeMessages.en,
        language,
        sources: [],
      });
    }

    const knowledgeContext = relevantSchemes.map((scheme) => ({
      name: scheme.name,
      description: scheme.description,
      benefit: scheme.benefit,
      maximumAssistance: scheme.maximumAssistance,
      eligibility: scheme.eligibility,
      documents: scheme.documents,
      conditions: scheme.conditions,
      applicationSteps: scheme.applicationSteps,
      applicationDeadline: scheme.applicationDeadline,
      officialUrl: scheme.officialUrl,
      source: scheme.sourceLabel,
      sourceUrl: scheme.sourceUrl,
      lastVerified: scheme.sourceCheckedAt,
    }));
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: `Respond only in ${languageNames[language]}. Explain scheme information in simple language using only the supplied verified catalog records. Do not introduce any scheme, eligibility rule, benefit amount, deadline, document requirement, or application step that is absent from those records. Do not make the user's eligibility decision; direct eligibility questions to the rule-based checker and official portal. If the records do not answer the question, say that the information is unavailable. Do not ask for Aadhaar numbers, passwords, or other sensitive identifiers.\n\nVerified catalog records:\n${JSON.stringify(knowledgeContext)}`,
          },
          { role: 'user', content: question.trim() },
        ],
        temperature: 0.2,
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      console.error(`[SchemeSphere AI] Provider returned HTTP ${response.status}.`);
      return res.status(502).json({ error: 'The AI provider could not answer right now. Please try again later.' });
    }

    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) {
      console.error('[SchemeSphere AI] Provider returned no answer.');
      return res.status(502).json({ error: 'The AI provider returned an empty answer. Please try again.' });
    }

    return res.json({
      success: true,
      answer: answer.trim(),
      language,
      sources: relevantSchemes.map((scheme) => ({
        name: scheme.name,
        url: scheme.sourceUrl,
        label: scheme.sourceLabel,
        lastVerified: scheme.sourceCheckedAt,
      })),
    });
  } catch (error) {
    console.error('[SchemeSphere AI] Request failed:', error.message);
    return res.status(502).json({ error: 'The AI provider is unavailable. Please try again later.' });
  }
});

export default router;
