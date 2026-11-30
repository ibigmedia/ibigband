'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { BookOpen, Play, ExternalLink } from 'lucide-react';
import { useMusicStore } from '@/store/useMusicStore';
import type { PraiseVideo } from '@/types/praise';
import PraiseStrip from './PraiseStrip';
import PraiseThumb from './PraiseThumb';

// 홈 첫 화면: 유튜브 찬양 재생목록들 중 가장 최근 곡을 크게. 소리 나는 자동 재생은 하지 않고,
// 사진을 누르면 그 자리에서 재생하며 전역 음악 플레이어는 잠시 멈춥니다.

// 서버와 브라우저의 날짜 표기가 달라 화면이 어긋나지 않도록 직접 만듭니다(서울 시각 기준).
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDate(iso: string, locale: string) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const d = new Date(t + 9 * 60 * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const day = d.getUTCDate();
  return locale === 'ko' ? `${y}.${m + 1}.${day}` : `${MONTHS_EN[m]} ${day}, ${y}`;
}

type Props = {
  videos: PraiseVideo[];
  /** home: 홈 첫 화면(제목 h1, 지난 찬양 4곡) · page: 찬양 페이지(제목 h2, 노래 찬양 전체 + 연주곡 줄) */
  variant?: 'home' | 'page';
};

export default function PraiseHero({ videos, variant = 'home' }: Props) {
  const isPage = variant === 'page';
  const t = useTranslations('home');
  const locale = useLocale();
  const [current, setCurrent] = useState<PraiseVideo>(videos[0]);
  const [playing, setPlaying] = useState(false);
  const isLatest = current.videoId === videos[0].videoId;

  const play = (video: PraiseVideo = current) => {
    useMusicStore.getState().setIsPlaying(false);
    setCurrent(video);
    setPlaying(true);
  };

  // '지난 찬양' 줄은 노래 찬양만 (연주곡은 히어로에만, 찬양 페이지에서는 따로 한 줄)
  const others = videos.filter((v) => !v.instrumental && v.videoId !== current.videoId).slice(0, isPage ? 24 : 4);
  const instrumentals = isPage ? videos.filter((v) => v.instrumental && v.videoId !== current.videoId) : [];
  const Title = isPage ? 'h2' : 'h1';
  const date = formatDate(current.publishedAt, locale);

  return (
    <section className={`${isPage ? 'pt-4' : 'pt-20 md:pt-32'} pb-10 md:pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto`} aria-labelledby="praise-hero-title">
      <div className="grid lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-6 md:gap-10 items-center">
        {/* 영상 */}
        <div className="relative w-full aspect-video rounded-ibig overflow-hidden bg-[#121110] border border-[#E0DBD0] shadow-[0_12px_40px_rgba(18,17,16,0.10)]">
          {playing ? (
            <iframe
              key={current.videoId}
              src={`https://www.youtube-nocookie.com/embed/${current.videoId}?autoplay=1&rel=0&playsinline=1`}
              title={current.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="absolute inset-0 w-full h-full"
            />
          ) : (
            <button
              type="button"
              onClick={() => play()}
              className="group absolute inset-0 w-full h-full"
              aria-label={t('praisePlayAria', { name: current.name })}
            >
              <PraiseThumb videoId={current.videoId} priority className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.02]" />
              <span className="absolute inset-0 bg-[#121110]/10 group-hover:bg-[#121110]/20 transition-colors" aria-hidden="true" />
              <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                <span className="w-16 h-16 md:w-24 md:h-24 rounded-full bg-[#FFFDF9]/95 text-[#B3350F] flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:scale-105">
                  <Play className="w-7 h-7 md:w-10 md:h-10 fill-current ml-1" />
                </span>
              </span>
            </button>
          )}
        </div>

        {/* 곡 정보 */}
        <div className="flex flex-col items-start text-left">
          <p className="text-[13px] md:text-sm font-bold text-t-copper tracking-wide mb-2 md:mb-4 flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-[#E8481C]" aria-hidden="true" />
            {isLatest ? t('praiseNew') : t('praiseFromList')}
            {date && <span className="font-medium text-t-soft">· {date}</span>}
          </p>
          <Title id="praise-hero-title" className="text-[40px] sm:text-[52px] md:text-[64px] lg:text-[72px] font-extrabold leading-[1.05] tracking-[-0.04em] text-[#121110] break-keep">
            {current.name}
          </Title>
          {current.subtitle && (
            <p className="mt-2 md:mt-3 text-lg md:text-2xl font-bold text-t-muted tracking-tight">{current.subtitle}</p>
          )}
          {current.scripture && (
            <p className="mt-3 md:mt-4 inline-flex items-center gap-2 text-[15px] md:text-base text-t-muted">
              <BookOpen size={18} className="text-t-copper shrink-0" aria-hidden="true" />
              {current.scripture}
            </p>
          )}
          {current.tags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {current.tags.map((tag) => (
                <li key={tag} className="text-[13px] font-medium text-t-muted bg-[#ECE7DC] rounded-full px-3 py-1">{tag}</li>
              ))}
            </ul>
          )}
          <div className="mt-6 md:mt-8 flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => play()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 bg-[#B3350F] hover:bg-[#9A2D0C] text-white px-7 rounded-full font-bold text-[15px] transition-colors"
            >
              <Play size={18} className="fill-current" aria-hidden="true" /> {t('praisePlay')}
            </button>
            <a
              href={`https://www.youtube.com/watch?v=${current.videoId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 border border-[#121110]/20 text-[#121110] hover:bg-[#121110]/5 px-7 rounded-full font-semibold text-[15px] transition-colors"
            >
              {t('praiseWatchYoutube')} <ExternalLink size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      {others.length > 0 && <PraiseStrip videos={others} onSelect={play} title={t(isPage ? 'praiseAllSongs' : 'praisePrevious')} headingAs={isPage ? 'h3' : 'h2'} />}
      {instrumentals.length > 0 && <PraiseStrip videos={instrumentals} onSelect={play} title={t('praiseInstrumental')} headingAs={isPage ? 'h3' : 'h2'} />}
    </section>
  );
}
