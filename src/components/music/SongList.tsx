'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Play, Pause, Shuffle, Search, X, FileText, ChevronDown } from 'lucide-react';
import type { MusicAlbum } from '@/types/music';
import { useMusicStore } from '@/store/useMusicStore';
import { buildLibrary, searchLibrary } from '@/lib/music/library';

const FIRST = 10;

// 음악 페이지 맨 위: 곡 찾기 · 전체 듣기 · 섞어 듣기 · 최신 곡 목록(멜론·스포티파이의 곡 목록처럼 줄을 누르면 바로 재생).
// 처음에는 최근 곡 10개만 보이고, '모든 곡 보기'로 펼칩니다. 찾을 때는 맞는 곡을 모두 보여 줍니다.
export default function SongList({ albums }: { albums: MusicAlbum[] }) {
  const t = useTranslations('music');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const library = useMemo(() => buildLibrary(albums), [albums]);
  const results = useMemo(() => searchLibrary(library, query), [library, query]);
  const shown = query ? results : open ? library : library.slice(0, FIRST);

  const activeId = useMusicStore((s) => s.activeTrack?.id);
  const isPlaying = useMusicStore((s) => s.isPlaying);
  const { playQueue, setIsPlaying } = useMusicStore();

  const list = query ? results : library;
  const play = (i: number) => {
    const item = list[i];
    if (item.track.id === activeId) return setIsPlaying(!isPlaying);
    playQueue(list.map((x) => x.track), i, { lang: item.langs.includes('ko') ? 'ko' : item.langs[0] });
  };
  const showLyrics = (i: number) => {
    const item = list[i];
    if (item.track.id !== activeId) play(i);
    useMusicStore.setState({ selectedAlbum: item.album });
  };

  return (
    <section className="flex flex-col gap-5" aria-labelledby="music-title">
      <div className="flex flex-col md:flex-row md:items-end gap-4 md:gap-6">
        <h1 id="music-title" className="text-[32px] lg:text-[40px] font-extrabold tracking-tight text-[#121110] font-serif shrink-0">
          {t('pageTitle')}<span className="text-t-copper">.</span>
        </h1>
        <div className="flex flex-1 flex-col sm:flex-row sm:items-center gap-2 md:justify-end">
          <label className="relative w-full sm:flex-1 sm:max-w-md">
            <span className="sr-only">{t('searchPlaceholder')}</span>
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-t-soft" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full h-12 pl-11 pr-10 rounded-full bg-white border border-[#E0DBD0] text-[15px] text-[#121110] placeholder:text-t-soft focus:outline-none focus:border-[#B3350F] focus:ring-2 focus:ring-[#B3350F]/15"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label={t('searchClear')} className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-t-soft hover:bg-[#ECE7DC]">
                <X className="w-4 h-4" />
              </button>
            )}
          </label>
          <div className="flex gap-2">
          <button
            type="button"
            onClick={() => list.length && playQueue(list.map((x) => x.track), 0)}
            className="flex-1 sm:flex-none justify-center h-12 px-5 rounded-full bg-[#B3350F] text-white font-bold text-[15px] inline-flex items-center gap-2 hover:bg-[#9c2d0c] transition-colors"
          >
            <Play className="w-4 h-4 fill-current" /> {t('playAll')}
          </button>
          <button
            type="button"
            onClick={() => list.length && playQueue(list.map((x) => x.track), Math.floor(Math.random() * list.length), { shuffle: true })}
            className="flex-1 sm:flex-none justify-center h-12 px-5 rounded-full border border-[#121110]/15 text-[#121110] font-bold text-[15px] inline-flex items-center gap-2 hover:bg-[#121110]/5 transition-colors"
          >
            <Shuffle className="w-4 h-4" /> {t('shuffle')}
          </button>
          </div>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="py-10 text-center text-t-muted">{t('noResults', { q: query })}</p>
      ) : (
        <ol className="flex flex-col border-t border-[#E0DBD0]">
          {shown.map((item, i) => {
            const active = item.track.id === activeId;
            return (
              <li key={`${item.album.id}-${item.track.id}`} className="border-b border-[#E0DBD0]/70">
                <div className={`group flex items-center gap-3 md:gap-4 px-2 md:px-3 py-2 rounded-xl transition-colors ${active ? 'bg-[#B3350F]/[0.07]' : 'hover:bg-[#ECE7DC]/60'}`}>
                  <button
                    type="button"
                    onClick={() => play(i)}
                    aria-label={`${active && isPlaying ? t('playerPause') : t('playerPlay')}: ${item.name}`}
                    className="flex items-center gap-3 md:gap-4 flex-1 min-w-0 text-left"
                  >
                    <span className="w-6 text-center text-sm font-semibold text-t-soft shrink-0 tabular-nums">
                      {active && isPlaying ? (
                        <span className="eq inline-flex items-end gap-[2px] h-3.5" aria-hidden="true"><i /><i /><i /></span>
                      ) : (
                        <>
                          <span className="group-hover:hidden">{i + 1}</span>
                          <Play className="w-4 h-4 mx-auto fill-current text-t-copper hidden group-hover:block" aria-hidden="true" />
                        </>
                      )}
                    </span>
                    <span className="w-11 h-11 rounded-md overflow-hidden relative shrink-0 bg-[#ECE7DC]">
                      {item.album.coverUrl && <Image src={item.album.coverUrl} alt="" fill className="object-cover" sizes="44px" />}
                      {active && !isPlaying && <span className="absolute inset-0 bg-black/30 flex items-center justify-center"><Pause className="w-4 h-4 text-white fill-current" /></span>}
                    </span>
                    <span className="flex flex-col min-w-0 flex-1">
                      <span className={`font-bold text-[15px] md:text-base truncate ${active ? 'text-t-copper' : 'text-[#121110]'}`}>{item.name}</span>
                      <span className="text-[13px] text-t-muted truncate">{item.album.type === 'Single' ? `IBIG band · ${t('single')}` : item.album.title.normalize('NFC')}</span>
                    </span>
                    {item.langs.filter((l) => l !== 'ko').map((l) => (
                      <span key={l} className="hidden sm:inline-block text-[12px] font-bold uppercase text-t-copper border border-[#B3350F]/30 rounded px-1.5 py-0.5 shrink-0">{l}</span>
                    ))}
                    <span className="hidden sm:block w-12 text-right text-[13px] text-t-muted tabular-nums shrink-0">{item.track.duration}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => showLyrics(i)}
                    aria-label={`${t('lyrics')}: ${item.name}`}
                    className="w-10 h-10 rounded-full flex items-center justify-center text-t-soft hover:text-t-copper hover:bg-white shrink-0 transition-colors"
                  >
                    <FileText className="w-[18px] h-[18px]" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {!query && library.length > FIRST && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="self-center h-11 px-5 rounded-full border border-[#121110]/15 text-[#121110] font-semibold text-[15px] inline-flex items-center gap-2 hover:bg-[#121110]/5 transition-colors"
        >
          {open ? t('showLess') : t('showAll', { count: library.length })}
          <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      )}

      <style>{`
        .eq i { width: 3px; background: #B3350F; border-radius: 1px; animation: eq 0.9s ease-in-out infinite; }
        .eq i:nth-child(2) { animation-delay: .2s; } .eq i:nth-child(3) { animation-delay: .4s; }
        @keyframes eq { 0%,100% { height: 30%; } 50% { height: 100%; } }
        @media (prefers-reduced-motion: reduce) { .eq i { animation: none; height: 70%; } }
      `}</style>
    </section>
  );
}
