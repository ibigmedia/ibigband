'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { PraiseSongExtras } from '@/types/praise';

// 곡 페이지 가사: 한국어·영어가 둘 다 있으면 탭으로
export default function SongLyrics({ lyrics }: { lyrics: PraiseSongExtras['lyrics'] }) {
  const t = useTranslations('song');
  const [lang, setLang] = useState(lyrics[0]?.lang);
  const current = lyrics.find((l) => l.lang === lang) ?? lyrics[0];
  if (!current) return null;
  return (
    <div>
      {lyrics.length > 1 && (
        <div role="tablist" aria-label={t('lyricsLang')} className="inline-flex gap-1 rounded-full bg-[#ECE7DC] p-1 mb-5">
          {lyrics.map((l) => (
            <button
              key={l.lang}
              type="button"
              role="tab"
              aria-selected={l.lang === current.lang}
              onClick={() => setLang(l.lang)}
              className={`min-h-[40px] px-4 rounded-full text-[14px] font-bold ${l.lang === current.lang ? 'bg-[#121110] text-white' : 'text-t-muted hover:text-[#121110]'}`}
            >
              {l.lang === 'ko' ? '한국어' : 'English'}
            </button>
          ))}
        </div>
      )}
      <pre lang={current.lang} className="whitespace-pre-wrap font-sans text-[17px] md:text-lg leading-[1.9] text-[#121110]">{current.text}</pre>
    </div>
  );
}
