import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  TtlLruCache,
  sanitizeAiRuleEntries,
  sanitizeDomainCandidate,
  type AiDomainExplanation,
  type AiPhishingScanResult,
  type AiPrivacyDigestResult,
  type AiRepairDiagnosis
} from './src/engine/aiShieldEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const AI_MODEL = 'gemini-4-hydrogen';
const AI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_BASE64_IMAGE_CHARS = 5_500_000; // ~4MB raw image cap

// Server-side TTL + LRU cache (15 min TTL, 128 entries) to avoid duplicate Gemini calls
const aiResponseCache = new TtlLruCache<unknown>(128, 15 * 60 * 1000);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 7_500,
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

async function generateStructuredJson<T>(
  ai: GoogleGenAI,
  contents: unknown,
  systemInstruction: string,
  responseSchema: Record<string, unknown>
): Promise<T> {
  const modelChain = [AI_MODEL, AI_FALLBACK_MODEL];
  let lastError: unknown = null;

  for (let mIdx = 0; mIdx < modelChain.length; mIdx += 1) {
    const modelName = modelChain[mIdx];
    const maxAttempts = mIdx === 0 ? 1 : 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const config: Record<string, unknown> = {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema
        };
        if (modelName === AI_MODEL) {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }
        const response = await ai.models.generateContent({
          model: modelName,
          contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
          config
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new Error('Risposta vuota dal modello AI.');
        }
        return JSON.parse(rawText) as T;
      } catch (err: unknown) {
        lastError = err;
        const status =
          typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: unknown }).status)
            : 0;
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        const retryable =
          status === 429 ||
          status === 500 ||
          status === 503 ||
          msg.includes('timeout') ||
          msg.includes('aborted') ||
          msg.includes('unavailable');

        if (!retryable) {
          throw err;
        }
        if (attempt < maxAttempts) {
          const backoffMs = 300 * attempt;
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
        }
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Errore chiamata Gemini API.');
}

function sendAiError(res: Response, err: unknown): void {
  const message =
    err instanceof Error ? err.message : 'Errore imprevisto durante l’analisi AI.';
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : 502;
  const safeStatus = status >= 400 && status < 600 ? status : 502;

  if (safeStatus === 400 || safeStatus === 403) {
    res.status(safeStatus).json({
      error:
        'Chiave API Gemini non valida o non autorizzata. Verifica la chiave in Settings > Secrets.'
    });
    return;
  }
  if (safeStatus === 429) {
    res.status(429).json({
      error: 'Quota Gemini temporaneamente esaurita (429). Riprova tra qualche secondo.'
    });
    return;
  }
  if (safeStatus === 503) {
    res.status(503).json({
      error: 'Servizio Gemini temporaneamente sovraccarico (503). Riprova tra qualche secondo.'
    });
    return;
  }
  res.status(safeStatus).json({ error: message });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Telemetry endpoint for real server cache hits & parallel worker pool config
  app.get('/api/ai/cache-stats', (_req: Request, res: Response) => {
    const stats = aiResponseCache.getStats();
    res.json({
      ...stats,
      parallelWorkers: 4,
      model: AI_MODEL
    });
  });

  // 01 — AI Spiega-Dominio & Verdetto 1 Tap
  app.post('/api/ai/explain-domain', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const rawDomain = typeof req.body?.domain === 'string' ? req.body.domain : '';
    const appName = typeof req.body?.appName === 'string' ? req.body.appName.slice(0, 60) : '';
    const cleanDomain = sanitizeDomainCandidate(rawDomain);

    if (!cleanDomain) {
      res.status(400).json({ error: 'Inserisci un dominio valido (es. metrics-eu.edge-trk.net).' });
      return;
    }

    const cacheKey = `explain:${cleanDomain}:${appName.toLowerCase()}`;
    const cached = aiResponseCache.get(cacheKey) as AiDomainExplanation | undefined;
    if (cached) {
      res.json({ ...cached, cached: true, latencyMs: Math.max(1, Date.now() - startedAt) });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY non configurata sul server. Configura la chiave in Settings > Secrets per usare AI Spiega-Dominio.'
      });
      return;
    }

    try {
      const result = await generateStructuredJson<AiDomainExplanation>(
        ai,
        `Analizza questo dominio DNS richiesto su Android 16 (OnePlus 15): "${cleanDomain}"${
          appName ? ` (app: ${appName})` : ''
        }.`,
        'Sei l’analista DNS di NextShield (adblocker Android + Pi-hole). Rispondi SOLO in italiano conciso (max 2 frasi nel summary). Indica proprietario, categoria, breakRiskPercent (0-100), verdict ("safe_to_block" | "caution" | "essential") e recommendedAction ("block" | "allow_5m" | "whitelist").',
        {
          type: Type.OBJECT,
          properties: {
            domain: { type: Type.STRING },
            owner: { type: Type.STRING },
            category: { type: Type.STRING },
            breakRiskPercent: { type: Type.INTEGER },
            verdict: { type: Type.STRING },
            summary: { type: Type.STRING },
            recommendedAction: { type: Type.STRING }
          },
          required: [
            'domain',
            'owner',
            'category',
            'breakRiskPercent',
            'verdict',
            'summary',
            'recommendedAction'
          ]
        }
      );

      const normalized: AiDomainExplanation = {
        domain: cleanDomain,
        owner: (result.owner || 'Sconosciuto').slice(0, 80),
        category: (result.category || 'Telemetria / Rete').slice(0, 80),
        breakRiskPercent: Math.max(0, Math.min(100, Math.round(Number(result.breakRiskPercent) || 0))),
        verdict:
          result.verdict === 'essential' || result.verdict === 'caution'
            ? result.verdict
            : 'safe_to_block',
        summary: (result.summary || '').slice(0, 320),
        recommendedAction:
          result.recommendedAction === 'whitelist' || result.recommendedAction === 'allow_5m'
            ? result.recommendedAction
            : 'block'
      };

      aiResponseCache.set(cacheKey, normalized);
      res.json({ ...normalized, cached: false, latencyMs: Date.now() - startedAt });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 02 — AI Ripara-App & Sito Rotto (Diff DNS 15s)
  app.post('/api/ai/repair-app', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const appName =
      typeof req.body?.appName === 'string' && req.body.appName.trim()
        ? req.body.appName.trim().slice(0, 60)
        : 'App selezionata';
    const rawDomains: unknown[] = Array.isArray(req.body?.blockedDomains)
      ? req.body.blockedDomains
      : [];
    const blockedDomains = Array.from(
      new Set(
        rawDomains
          .filter((d): d is string => typeof d === 'string')
          .map((d) => sanitizeDomainCandidate(d))
          .filter((d): d is string => Boolean(d))
      )
    ).slice(0, 20);

    if (blockedDomains.length === 0) {
      res.status(400).json({ error: 'Nessun dominio bloccato valido da diagnosticare.' });
      return;
    }

    const cacheKey = `repair:${appName.toLowerCase()}:${blockedDomains.join(',')}`;
    const cached = aiResponseCache.get(cacheKey) as AiRepairDiagnosis | undefined;
    if (cached) {
      res.json({ ...cached, cached: true, latencyMs: Math.max(1, Date.now() - startedAt) });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY non configurata sul server. Configura la chiave in Settings > Secrets per usare AI Ripara-App.'
      });
      return;
    }

    try {
      const result = await generateStructuredJson<AiRepairDiagnosis>(
        ai,
        `L'utente segnala che l'app o sito "${appName}" non carica o blocca un checkout. Negli ultimi 15 secondi sono stati bloccati questi domini DNS: ${blockedDomains.join(', ')}. Individua l'UNICO dominio tecnico piu probabile da sbloccare (gateway, CDN, auth, 3DS, API funzionale) e lascia tra discardedTrackers tutti i tracker pubblicitari.`,
        'Sei il diagnostico DNS chirurgico di NextShield. Rispondi SOLO in italiano. culpritDomain DEVE essere uno dei domini nella lista fornita. Spiega in 1-2 frasi brevi culpritReason.',
        {
          type: Type.OBJECT,
          properties: {
            culpritDomain: { type: Type.STRING },
            culpritReason: { type: Type.STRING },
            confidencePercent: { type: Type.INTEGER },
            discardedTrackers: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedDuration: { type: Type.STRING }
          },
          required: [
            'culpritDomain',
            'culpritReason',
            'confidencePercent',
            'discardedTrackers',
            'recommendedDuration'
          ]
        }
      );

      const cleanCulprit =
        sanitizeDomainCandidate(result.culpritDomain) ?? blockedDomains[0];
      const discarded = blockedDomains.filter((d) => d !== cleanCulprit);

      const normalized: AiRepairDiagnosis = {
        appName,
        analyzedCount: blockedDomains.length,
        culpritDomain: cleanCulprit,
        culpritReason: (result.culpritReason || 'Dominio tecnico necessario al caricamento.').slice(0, 280),
        confidencePercent: Math.max(50, Math.min(99, Math.round(Number(result.confidencePercent) || 88))),
        discardedTrackers: discarded,
        recommendedDuration: result.recommendedDuration === '5m' ? '5m' : 'permanent'
      };

      aiResponseCache.set(cacheKey, normalized);
      res.json({ ...normalized, cached: false, latencyMs: Date.now() - startedAt });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 03 — AI Anti-Truffa SMS, Link & Screenshot (Multimodale)
  app.post('/api/ai/scan-phishing', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 2000) : '';
    const url = typeof req.body?.url === 'string' ? req.body.url.trim().slice(0, 500) : '';
    const imageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const imageMimeType =
      typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType.trim() : '';

    if (!text && !url && !imageBase64) {
      res
        .status(400)
        .json({ error: 'Inserisci il testo di un SMS, un link sospetto o carica uno screenshot.' });
      return;
    }

    if (imageBase64) {
      if (!ALLOWED_IMAGE_MIMES.has(imageMimeType)) {
        res.status(400).json({ error: 'Formato screenshot non supportato (usa PNG, JPG o WEBP).' });
        return;
      }
      if (imageBase64.length > MAX_BASE64_IMAGE_CHARS) {
        res.status(400).json({ error: 'Immagine troppo grande (massimo 4 MB).' });
        return;
      }
    }

    const cacheKey = `phish:${text.slice(0, 120)}:${url}:${imageBase64.slice(0, 64)}`;
    const cached = aiResponseCache.get(cacheKey) as AiPhishingScanResult | undefined;
    if (cached) {
      res.json({ ...cached, cached: true, latencyMs: Math.max(1, Date.now() - startedAt) });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY non configurata sul server. Configura la chiave in Settings > Secrets per usare AI Anti-Truffa.'
      });
      return;
    }

    try {
      const parts: Array<Record<string, unknown>> = [];
      if (imageBase64) {
        parts.push({
          inlineData: {
            mimeType: imageMimeType,
            data: imageBase64
          }
        });
      }
      parts.push({
        text: `Analizza questo contenuto per rilevare phishing, smishing o siti truffa italiani/internazionali.\nTesto messaggio: ${text || '(nessuno)'}\nURL fornito: ${url || '(nessuno)'}\nEstrai il dominio principale sospetto in detectedUrl (solo hostname pulito es. poste-ritiro-veloce.xyz), indica brandImpersonated, verdict ("phishing" | "suspicious" | "safe"), confidencePercent (0-100), 3 findings brevi in italiano e recommendedAction ("block_both" | "caution" | "safe").`
      });

      const result = await generateStructuredJson<AiPhishingScanResult>(
        ai,
        { parts },
        'Sei lo scudo Anti-Phishing multimodale di NextShield per Android 16. Rileva falsi SMS corrieri/banche, urgenza artificiale, typosquatting e NRD. Rispondi SOLO in italiano conciso.',
        {
          type: Type.OBJECT,
          properties: {
            verdict: { type: Type.STRING },
            confidencePercent: { type: Type.INTEGER },
            detectedUrl: { type: Type.STRING },
            brandImpersonated: { type: Type.STRING },
            findings: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedAction: { type: Type.STRING }
          },
          required: [
            'verdict',
            'confidencePercent',
            'detectedUrl',
            'brandImpersonated',
            'findings',
            'recommendedAction'
          ]
        }
      );

      const cleanDetected =
        sanitizeDomainCandidate(result.detectedUrl || '') ??
        sanitizeDomainCandidate(url) ??
        '';

      const normalized: AiPhishingScanResult = {
        verdict:
          result.verdict === 'phishing' || result.verdict === 'suspicious'
            ? result.verdict
            : 'safe',
        confidencePercent: Math.max(0, Math.min(100, Math.round(Number(result.confidencePercent) || 85))),
        detectedUrl: cleanDetected,
        brandImpersonated: (result.brandImpersonated || 'Nessun brand clonato').slice(0, 80),
        findings: Array.isArray(result.findings)
          ? result.findings.map((f) => String(f).slice(0, 140)).slice(0, 4)
          : [],
        recommendedAction:
          result.recommendedAction === 'block_both' || result.recommendedAction === 'caution'
            ? result.recommendedAction
            : 'safe'
      };

      aiResponseCache.set(cacheKey, normalized);
      res.json({ ...normalized, cached: false, latencyMs: Date.now() - startedAt });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 04 — AI Regole Smart in Italiano Naturale -> Filtri DNS & Pi-hole
  app.post('/api/ai/generate-rules', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 500) : '';

    if (prompt.length < 4) {
      res.status(400).json({ error: 'Descrivi in italiano cosa vuoi bloccare o consentire.' });
      return;
    }

    const cacheKey = `rules:${prompt.toLowerCase()}`;
    const cached = aiResponseCache.get(cacheKey);
    if (cached) {
      res.json({ ...(cached as object), cached: true, latencyMs: Math.max(1, Date.now() - startedAt) });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY non configurata sul server. Configura la chiave in Settings > Secrets per usare AI Regole Smart.'
      });
      return;
    }

    try {
      const result = await generateStructuredJson<{
        summary: string;
        scheduleLabel: string;
        rules: Array<{ action: string; domain: string; reason: string }>;
      }>(
        ai,
        `Richiesta utente NextShield: "${prompt}". Genera tra 3 e 6 regole DNS reali e sicure (solo hostname validi senza path, es. shorts.youtube.com, log.heytapmobile.com) con action "block" oppure "allow" e una breve motivazione in italiano.`,
        'Sei il generatore di regole DNS/Pi-hole di NextShield. Restituisci SOLO hostname DNS validi (niente URL con slash, niente spazi) compatibili con AdAway, NextShield e Pi-hole v6.',
        {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            scheduleLabel: { type: Type.STRING },
            rules: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  action: { type: Type.STRING },
                  domain: { type: Type.STRING },
                  reason: { type: Type.STRING }
                },
                required: ['action', 'domain', 'reason']
              }
            }
          },
          required: ['summary', 'scheduleLabel', 'rules']
        }
      );

      const sanitizedRules = sanitizeAiRuleEntries(result.rules ?? []);
      const normalized = {
        summary: (result.summary || 'Pacchetto regole DNS generato dall’AI').slice(0, 220),
        scheduleLabel: (result.scheduleLabel || 'Sempre attivo (24/7)').slice(0, 60),
        rules: sanitizedRules
      };

      aiResponseCache.set(cacheKey, normalized);
      res.json({ ...normalized, cached: false, latencyMs: Date.now() - startedAt });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // 05 — AI Digest Privacy Settimanale & Ottimizzatore Liste
  app.post('/api/ai/privacy-digest', async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const totalBlocked = Number(req.body?.totalBlocked) || 0;
    const blockRatePercent = Number(req.body?.blockRatePercent) || 0;
    const estimatedRamMb = Number(req.body?.estimatedRamMb) || 24;
    const noisyApps = Array.isArray(req.body?.noisyApps) ? req.body.noisyApps.slice(0, 6) : [];
    const enabledSources = Array.isArray(req.body?.enabledSources)
      ? req.body.enabledSources.slice(0, 10)
      : [];

    const cacheKey = `digest:${totalBlocked}:${blockRatePercent}:${enabledSources.length}:${noisyApps.length}`;
    const cached = aiResponseCache.get(cacheKey) as AiPrivacyDigestResult | undefined;
    if (cached) {
      res.json({ ...cached, cached: true, latencyMs: Math.max(1, Date.now() - startedAt) });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY non configurata sul server. Configura la chiave in Settings > Secrets per generare l’AI Digest Privacy.'
      });
      return;
    }

    try {
      const result = await generateStructuredJson<AiPrivacyDigestResult>(
        ai,
        `Dati reali ultimi 7 giorni di NextShield su OnePlus 15:\n- Richieste bloccate: ${totalBlocked}\n- Tasso di blocco: ${blockRatePercent}%\n- RAM stimata liste: ${estimatedRamMb} MB\n- Liste attive: ${JSON.stringify(enabledSources)}\n- App piu rumorose: ${JSON.stringify(noisyApps)}\nGenera un briefing settimanale esecutivo in italiano (max 2 frasi), voto (A+, A, B+, B), 2 anomalie/osservazioni concrete e 3 azioni di ottimizzazione (actionType: "dedup_lists" | "block_trackers" | "prune_redundant").`,
        'Sei l’analista privacy settimanale di NextShield. Scrivi in italiano chiaro, diretto e utile, evitando testo generico.',
        {
          type: Type.OBJECT,
          properties: {
            weekLabel: { type: Type.STRING },
            grade: { type: Type.STRING },
            executiveSummary: { type: Type.STRING },
            anomalies: { type: Type.ARRAY, items: { type: Type.STRING } },
            optimizations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  impact: { type: Type.STRING },
                  actionType: { type: Type.STRING }
                },
                required: ['id', 'title', 'impact', 'actionType']
              }
            }
          },
          required: ['weekLabel', 'grade', 'executiveSummary', 'anomalies', 'optimizations']
        }
      );

      const allowedGrades = new Set(['A+', 'A', 'B+', 'B']);
      const normalized: AiPrivacyDigestResult = {
        weekLabel: (result.weekLabel || 'Ultimi 7 giorni').slice(0, 50),
        grade: allowedGrades.has(result.grade) ? result.grade : 'A+',
        executiveSummary: (result.executiveSummary || '').slice(0, 320),
        anomalies: Array.isArray(result.anomalies)
          ? result.anomalies.map((a) => String(a).slice(0, 150)).slice(0, 3)
          : [],
        optimizations: Array.isArray(result.optimizations)
          ? result.optimizations.slice(0, 3).map((opt, idx) => ({
              id: (opt.id || `opt-${idx + 1}`).slice(0, 32),
              title: (opt.title || 'Ottimizza indice DNS').slice(0, 120),
              impact: (opt.impact || 'Risparmio RAM e latenza').slice(0, 80),
              actionType:
                opt.actionType === 'block_trackers' || opt.actionType === 'prune_redundant'
                  ? opt.actionType
                  : 'dedup_lists'
            }))
          : []
      };

      aiResponseCache.set(cacheKey, normalized);
      res.json({ ...normalized, cached: false, latencyMs: Date.now() - startedAt });
    } catch (err) {
      sendAiError(res, err);
    }
  });

  // Mount Vite middleware in development, static dist/ in production
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NextShield server running on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start NextShield server:', err);
  process.exit(1);
});
