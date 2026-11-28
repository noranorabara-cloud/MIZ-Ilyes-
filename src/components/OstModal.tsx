import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Disc3,
  Globe,
  Link2,
  Loader2,
  Music,
  Pause,
  Play,
  Radio,
  Search,
  Skull,
  Trash2,
  Volume2,
} from 'lucide-react';
import { soundEngine, type OstPlaybackStatus } from '../game/audio/SoundEngine';
import { getDirection, getUiCopy } from '../game/i18n/translations';
import type { Language, OstConfig, OstTrack } from '../game/types';
import { GothicBackdrop, GothicCloseButton, GothicDivider, GothicPanel } from './GothicFrame';

interface OstModalProps {
  ost: OstConfig;
  language?: Language;
  onUpdateOst: (next: OstConfig) => void;
  onClose: () => void;
}

const QUICK_SEARCH_QUERIES = [
  'Dark Souls',
  'Castlevania',
  'Bloody Tears',
  'Devil May Cry',
  'Symphonic Metal',
  'Gothic Choir',
];

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const OstModal: React.FC<OstModalProps> = ({
  ost,
  language = 'en',
  onUpdateOst,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OstTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [directUrl, setDirectUrl] = useState('');
  const [directTitle, setDirectTitle] = useState('');
  const [showUrlForm, setShowUrlForm] = useState(false);

  const [playback, setPlayback] = useState<OstPlaybackStatus>(() => soundEngine.getOstStatus());

  const copy = getUiCopy(language);
  const dir = getDirection(language);

  useEffect(() => {
    return soundEngine.subscribeOstStatus(setPlayback);
  }, []);

  const runSearch = async (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setQuery(clean);
    setSearching(true);
    setSearchError(null);
    setHasSearched(true);
    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(clean)}`);
      if (!res.ok) {
        throw new Error(`Search failed (${res.status})`);
      }
      const data = (await res.json()) as { tracks?: OstTrack[] };
      setResults(Array.isArray(data.tracks) ? data.tracks : []);
    } catch {
      setSearchError(
        language === 'ar'
          ? 'تعذر الاتصال بخدمة البحث الموسيقي الآن. تأكد من الاتصال وحاول مجدداً.'
          : language === 'fr'
            ? 'Impossible de joindre la recherche musicale. Vérifiez votre connexion.'
            : 'Could not reach music search right now. Check connection and try again.'
      );
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handlePlayAsMainOst = (track: OstTrack) => {
    void soundEngine.playTrackNow(track);
    const exists = ost.savedTracks.some((t) => t.id === track.id || t.streamUrl === track.streamUrl);
    onUpdateOst({
      ...ost,
      mode: 'custom',
      activeTrack: track,
      savedTracks: exists ? ost.savedTracks : [track, ...ost.savedTracks].slice(0, 20),
    });
  };

  const handleSetBossOst = (track: OstTrack) => {
    const isAlreadyBoss = ost.bossTrack?.id === track.id;
    const exists = ost.savedTracks.some((t) => t.id === track.id || t.streamUrl === track.streamUrl);
    onUpdateOst({
      ...ost,
      mode: 'custom',
      bossTrack: isAlreadyBoss ? null : track,
      savedTracks: exists ? ost.savedTracks : [track, ...ost.savedTracks].slice(0, 20),
    });
  };

  const handleToggleSaveTrack = (track: OstTrack) => {
    const exists = ost.savedTracks.some((t) => t.id === track.id || t.streamUrl === track.streamUrl);
    const nextSaved = exists
      ? ost.savedTracks.filter((t) => t.id !== track.id && t.streamUrl !== track.streamUrl)
      : [track, ...ost.savedTracks].slice(0, 20);
    onUpdateOst({
      ...ost,
      savedTracks: nextSaved,
    });
  };

  const handleUseBuiltin = () => {
    soundEngine.unlock();
    onUpdateOst({
      ...ost,
      mode: 'builtin',
    });
  };

  const handleAddDirectUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const url = directUrl.trim();
    if (!url) return;
    const track: OstTrack = {
      id: `url_${Date.now()}`,
      title: directTitle.trim() || 'Custom Audio Stream',
      artist: 'Direct URL',
      streamUrl: url,
      durationSec: 180,
      isPreview: false,
      provider: 'URL',
    };
    setDirectUrl('');
    setDirectTitle('');
    setShowUrlForm(false);
    handlePlayAsMainOst(track);
  };

  const renderTrackRow = (track: OstTrack, inSavedList = false) => {
    const isMain = ost.mode === 'custom' && ost.activeTrack?.streamUrl === track.streamUrl;
    const isBoss = ost.mode === 'custom' && ost.bossTrack?.streamUrl === track.streamUrl;
    const isSaved = ost.savedTracks.some((t) => t.id === track.id || t.streamUrl === track.streamUrl);
    const isCurrentlyStreaming =
      playback.track?.streamUrl === track.streamUrl && (playback.isPlaying || playback.loading);

    return (
      <div
        key={`${inSavedList ? 'saved' : 'res'}_${track.id}`}
        className={`flex items-center gap-3 p-2.5 rounded-[2px] border transition-colors ${
          isMain
            ? 'border-[#c9a66b] bg-[#1e1310]'
            : 'border-[#c9a66b]/20 bg-[#0b0908] hover:border-[#c9a66b]/50'
        }`}
      >
        <div className="relative w-10 h-10 rounded-[2px] overflow-hidden border border-[#c9a66b]/30 bg-[#060504] shrink-0 flex items-center justify-center">
          {track.artworkUrl ? (
            <img
              src={track.artworkUrl}
              alt={track.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <Disc3 className="w-4 h-4 text-[#c9a66b]" />
          )}
          {isCurrentlyStreaming && (
            <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
              {playback.loading ? (
                <Loader2 className="w-4 h-4 text-[#c9a66b] animate-spin" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#ead3a8]" />
              )}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-xs sm:text-sm font-semibold text-[#ebe3d4] truncate">
            {track.title}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#9e9589] font-mono-num truncate mt-0.5">
            <span className="truncate">{track.artist}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#c9a66b] shrink-0">{formatDuration(track.durationSec)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handlePlayAsMainOst(track)}
            className={`min-h-[44px] px-3 rounded-[2px] border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              isMain ? 'ds-btn-primary text-[#ead3a8]' : 'ds-btn-secondary text-[#ebe3d4]'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={() => handleSetBossOst(track)}
            className={`min-h-[44px] px-2.5 rounded-[2px] border text-xs font-mono-num flex items-center gap-1 transition-colors cursor-pointer ${
              isBoss
                ? 'bg-[#2a1212] border-[#c9a66b] text-[#ead3a8]'
                : 'bg-[#0e0b09] border-[#c9a66b]/20 text-[#9e9589] hover:text-[#ebe3d4]'
            }`}
          >
            <Skull className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => handleToggleSaveTrack(track)}
            className={`min-h-[44px] min-w-[44px] rounded-[2px] border flex items-center justify-center transition-colors cursor-pointer ${
              isSaved
                ? 'bg-[#221210] border-[#c9a66b]/60 text-[#ead3a8]'
                : 'bg-[#0e0b09] border-[#c9a66b]/20 text-[#9e9589] hover:text-[#ebe3d4]'
            }`}
          >
            {inSavedList ? (
              <Trash2 className="w-3.5 h-3.5" />
            ) : isSaved ? (
              <BookmarkCheck className="w-3.5 h-3.5" />
            ) : (
              <Bookmark className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <GothicBackdrop zIndexClass="z-50">
      <GothicPanel className="max-w-3xl max-h-[90vh] flex flex-col">
        <div
          dir={dir}
          className="px-5 sm:px-6 py-4 border-b border-[#c9a66b]/25 bg-[#090706]/95 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2">
            <Music className="w-4 h-4 text-[#c9a66b]" />
            <h2 className="font-display text-lg font-bold tracking-[0.12em] text-[#ead3a8] uppercase">
              {copy.ost}
            </h2>
          </div>

          <GothicCloseButton onClick={onClose} label={copy.close} />
        </div>

        <div dir={dir} className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleUseBuiltin}
              className={`min-h-[56px] p-3 rounded-[2px] border text-start transition-all cursor-pointer flex items-center justify-between gap-3 ${
                ost.mode === 'builtin'
                  ? 'border-[#c9a66b] bg-[#1e1310] text-[#ead3a8]'
                  : 'border-[#c9a66b]/20 bg-[#0b0908] text-[#9e9589] hover:text-[#ebe3d4]'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-display font-bold uppercase tracking-wider">
                  <Radio className="w-3.5 h-3.5 text-[#c9a66b]" />
                  <span>Built-In Electric Metal</span>
                </div>
              </div>
              {ost.mode === 'builtin' && (
                <span className="text-[10px] font-mono-num uppercase text-[#ead3a8] font-bold">
                  ACTIVE
                </span>
              )}
            </button>

            <div
              className={`min-h-[56px] p-3 rounded-[2px] border flex items-center justify-between gap-3 ${
                ost.mode === 'custom' && ost.activeTrack
                  ? 'border-[#c9a66b] bg-[#1e1310] text-[#ead3a8]'
                  : 'border-[#c9a66b]/20 bg-[#0b0908] text-[#9e9589]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs font-display font-bold uppercase tracking-wider">
                  <Globe className="w-3.5 h-3.5 text-[#c9a66b]" />
                  <span>Internet Custom OST</span>
                </div>
                <div className="text-[11px] truncate mt-0.5">
                  {ost.activeTrack ? `${ost.activeTrack.title}` : '—'}
                </div>
              </div>

              {ost.mode === 'custom' && ost.activeTrack && (
                <button
                  type="button"
                  onClick={() => soundEngine.toggleCustomPause()}
                  aria-label="Play / Pause OST"
                  className="min-w-[44px] min-h-[44px] rounded-[2px] border border-[#c9a66b]/50 bg-white/5 hover:bg-white/10 text-[#ead3a8] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {playback.isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(query);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#9e9589] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Dark Souls, Castlevania, Gothic Metal..."
                className="w-full min-h-[44px] ps-9 pe-3 rounded-[2px] border border-[#c9a66b]/25 bg-[#070605] text-sm text-[#ebe3d4] placeholder-[#6d655c] focus:outline-none focus:border-[#c9a66b]"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !query.trim()}
              className="min-h-[44px] px-4 rounded-[2px] ds-btn-primary disabled:opacity-50 text-[#ead3a8] text-xs font-display font-bold tracking-wider cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowUrlForm((v) => !v)}
              className={`min-h-[44px] min-w-[44px] px-3 rounded-[2px] border text-xs font-medium cursor-pointer flex items-center justify-center shrink-0 ${
                showUrlForm
                  ? 'border-[#c9a66b] bg-[#211510] text-[#ead3a8]'
                  : 'border-[#c9a66b]/25 bg-[#0e0b09] text-[#c9a66b] hover:border-[#c9a66b]'
              }`}
            >
              <Link2 className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {QUICK_SEARCH_QUERIES.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => void runSearch(tag)}
                className="min-h-[36px] px-3 rounded-[2px] border border-[#c9a66b]/20 bg-[#0d0a08] hover:border-[#c9a66b]/60 hover:text-[#ead3a8] text-[#9e9589] transition-colors cursor-pointer"
              >
                {tag}
              </button>
            ))}
          </div>

          {showUrlForm && (
            <form
              onSubmit={handleAddDirectUrl}
              className="p-3 rounded-[2px] border border-[#c9a66b]/30 bg-[#0d0a08] space-y-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="url"
                  required
                  value={directUrl}
                  onChange={(e) => setDirectUrl(e.target.value)}
                  placeholder="https://example.com/track.mp3"
                  className="sm:col-span-2 min-h-[44px] px-3 rounded-[2px] border border-[#c9a66b]/25 bg-[#060504] text-xs text-[#ebe3d4] placeholder-[#6d655c] focus:outline-none"
                />
                <input
                  type="text"
                  value={directTitle}
                  onChange={(e) => setDirectTitle(e.target.value)}
                  placeholder="Title"
                  className="min-h-[44px] px-3 rounded-[2px] border border-[#c9a66b]/25 bg-[#060504] text-xs text-[#ebe3d4] placeholder-[#6d655c] focus:outline-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-[2px] ds-btn-primary text-[#ead3a8] text-xs font-semibold cursor-pointer"
                >
                  Load
                </button>
              </div>
            </form>
          )}

          {searchError && (
            <div className="p-3 rounded-[2px] border border-red-500/35 bg-red-950/30 text-xs text-red-300">
              {searchError}
            </div>
          )}

          {hasSearched && (
            <div className="space-y-2">
              {results.map((t) => renderTrackRow(t, false))}
            </div>
          )}

          {ost.savedTracks.length > 0 && (
            <>
              <GothicDivider />
              <div className="space-y-2">{ost.savedTracks.map((t) => renderTrackRow(t, true))}</div>
            </>
          )}
        </div>

        <div
          dir={dir}
          className="px-5 sm:px-6 py-3.5 border-t border-[#c9a66b]/25 bg-[#090706]/95 flex justify-end"
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-[2px] ds-btn-primary text-[#ead3a8] text-xs font-display font-bold tracking-wider uppercase cursor-pointer whitespace-nowrap"
          >
            {copy.close}
          </button>
        </div>
      </GothicPanel>
    </GothicBackdrop>
  );
};
