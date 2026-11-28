import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface NormalizedTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  streamUrl: string;
  durationSec: number;
  isPreview: boolean;
  provider: string;
}

let cachedAudiusHost: { host: string; fetchedAt: number } | null = null;

async function getAudiusHost(): Promise<string> {
  const now = Date.now();
  if (cachedAudiusHost && now - cachedAudiusHost.fetchedAt < 10 * 60 * 1000) {
    return cachedAudiusHost.host;
  }
  try {
    const res = await fetch('https://api.audius.co', { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      const json = (await res.json()) as { data?: string[] };
      if (Array.isArray(json.data) && json.data.length > 0) {
        const host = json.data[0].replace(/\/+$/, '');
        cachedAudiusHost = { host, fetchedAt: now };
        return host;
      }
    }
  } catch {
    // Fall back to default discovery provider
  }
  return 'https://discoveryprovider.audius.co';
}

async function searchItunes(query: string): Promise<NormalizedTrack[]> {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=14`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5500) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        trackId?: number;
        trackName?: string;
        artistName?: string;
        collectionName?: string;
        artworkUrl100?: string;
        previewUrl?: string;
        trackTimeMillis?: number;
      }>;
    };
    if (!Array.isArray(data.results)) return [];
    return data.results
      .filter((item) => item.previewUrl && item.trackName)
      .map((item) => ({
        id: `itunes_${item.trackId || Math.random().toString(36).slice(2, 9)}`,
        title: item.trackName || 'Unknown Track',
        artist: item.artistName || 'Unknown Artist',
        album: item.collectionName || '',
        artworkUrl: (item.artworkUrl100 || '').replace('100x100bb', '300x300bb'),
        streamUrl: item.previewUrl || '',
        durationSec: 30,
        isPreview: true,
        provider: 'iTunes',
      }));
  } catch {
    return [];
  }
}

async function searchAudius(query: string): Promise<NormalizedTrack[]> {
  try {
    const host = await getAudiusHost();
    const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=nightfall_eclipse&limit=10`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5500) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: Array<{
        id?: string;
        title?: string;
        duration?: number;
        genre?: string;
        user?: { name?: string; handle?: string };
        artwork?: { '480x480'?: string; '150x150'?: string };
      }>;
    };
    if (!Array.isArray(data.data)) return [];
    return data.data
      .filter((t) => t.id && t.title)
      .map((t) => ({
        id: `audius_${t.id}`,
        title: t.title || 'Unknown Track',
        artist: t.user?.name || t.user?.handle || 'Independent Artist',
        album: t.genre || 'Full Stream',
        artworkUrl: t.artwork?.['480x480'] || t.artwork?.['150x150'] || '',
        streamUrl: `${host}/v1/tracks/${encodeURIComponent(t.id!)}/stream?app_name=nightfall_eclipse`,
        durationSec: Math.max(15, Math.round(t.duration || 180)),
        isPreview: false,
        provider: 'Audius',
      }));
  } catch {
    return [];
  }
}

async function searchDeezer(query: string): Promise<NormalizedTrack[]> {
  try {
    const url = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=10`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: Array<{
        id?: number;
        title?: string;
        preview?: string;
        artist?: { name?: string };
        album?: { title?: string; cover_medium?: string };
      }>;
    };
    if (!Array.isArray(data.data)) return [];
    return data.data
      .filter((d) => d.preview && d.title)
      .map((d) => ({
        id: `deezer_${d.id || Math.random().toString(36).slice(2, 9)}`,
        title: d.title || 'Unknown Track',
        artist: d.artist?.name || 'Unknown Artist',
        album: d.album?.title || '',
        artworkUrl: d.album?.cover_medium || '',
        streamUrl: d.preview || '',
        durationSec: 30,
        isPreview: true,
        provider: 'Deezer',
      }));
  } catch {
    return [];
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/music/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const query = rawQ.slice(0, 100);
    if (!query) {
      res.json({ tracks: [] });
      return;
    }

    const [audiusTracks, itunesTracks] = await Promise.all([
      searchAudius(query),
      searchItunes(query),
    ]);

    let combined: NormalizedTrack[] = [];
    const maxLen = Math.max(audiusTracks.length, itunesTracks.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < audiusTracks.length) combined.push(audiusTracks[i]);
      if (i < itunesTracks.length) combined.push(itunesTracks[i]);
    }

    if (combined.length < 4) {
      const deezerTracks = await searchDeezer(query);
      combined = combined.concat(deezerTracks);
    }

    const seen = new Set<string>();
    const tracks: NormalizedTrack[] = [];
    for (const t of combined) {
      const key = `${t.title.toLowerCase().trim()}__${t.artist.toLowerCase().trim()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      tracks.push(t);
      if (tracks.length >= 20) break;
    }

    res.json({ tracks });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        forwardConsole: false,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`NIGHTFALL: ECLIPSE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
