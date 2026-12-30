import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface SearchVideoItem {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
}

function readRunsText(obj: unknown): string {
  if (!obj || typeof obj !== 'object') return '';
  const rec = obj as { simpleText?: string; runs?: { text?: string }[] };
  if (typeof rec.simpleText === 'string') return rec.simpleText;
  if (Array.isArray(rec.runs)) {
    return rec.runs.map((r) => (typeof r?.text === 'string' ? r.text : '')).join('');
  }
  return '';
}

function collectVideoRenderers(node: unknown, out: SearchVideoItem[], limit: number): void {
  if (!node || typeof node !== 'object' || out.length >= limit) return;
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length && out.length < limit; i++) {
      collectVideoRenderers(node[i], out, limit);
    }
    return;
  }

  const rec = node as Record<string, unknown>;
  if (rec.videoRenderer && typeof rec.videoRenderer === 'object') {
    const vr = rec.videoRenderer as Record<string, unknown>;
    const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
    const title = readRunsText(vr.title);
    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId) && title) {
      const channel =
        readRunsText(vr.ownerText) || readRunsText(vr.longBylineText) || 'YouTube';
      const duration = readRunsText(vr.lengthText) || 'Video';
      const views =
        readRunsText(vr.shortViewCountText) || readRunsText(vr.viewCountText) || '';
      if (!out.some((item) => item.videoId === videoId)) {
        out.push({
          videoId,
          title,
          channel,
          duration,
          views,
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
      }
    }
  }

  for (const key of Object.keys(rec)) {
    if (out.length >= limit) break;
    collectVideoRenderers(rec[key], out, limit);
  }
}

function extractYtInitialData(html: string): unknown | null {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = '];
  for (const marker of markers) {
    const startIdx = html.indexOf(marker);
    if (startIdx === -1) continue;
    const jsonStart = html.indexOf('{', startIdx + marker.length);
    if (jsonStart === -1) continue;
    const endScript = html.indexOf(';</script>', jsonStart);
    if (endScript === -1) continue;
    const raw = html.slice(jsonStart, endScript).trim();
    try {
      return JSON.parse(raw);
    } catch {
      // Try finding last closing brace before trailing semicolons
      const lastBrace = raw.lastIndexOf('}');
      if (lastBrace > 0) {
        try {
          return JSON.parse(raw.slice(0, lastBrace + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

async function searchYouTube(query: string): Promise<SearchVideoItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=tr&gl=TR`;
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });
    if (!response.ok) {
      throw new Error(`YouTube HTTP ${response.status}`);
    }
    const html = await response.text();
    const initialData = extractYtInitialData(html);
    if (!initialData) {
      throw new Error('Could not parse YouTube search results');
    }
    const results: SearchVideoItem[] = [];
    collectVideoRenderers(initialData, results, 12);
    return results;
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/youtube/search', async (req: Request, res: Response) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery || rawQuery.length > 120) {
      res.status(400).json({ error: 'Arama kelimesi boş veya çok uzun.', results: [] });
      return;
    }

    try {
      const results = await searchYouTube(rawQuery);
      res.json({ query: rawQuery, results });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Arama başarısız.';
      res.status(502).json({
        error: 'Şu an YouTube aramasına ulaşılamadı, hazır listeden seçebilir veya link yapıştırabilirsin.',
        detail: message,
        results: [],
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Axor 1840 server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
