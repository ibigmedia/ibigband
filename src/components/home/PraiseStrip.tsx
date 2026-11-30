'use client';

import { useTranslations } from 'next-intl';
import { Play } from 'lucide-react';
import type { PraiseVideo } from '@/types/praise';
import PraiseThumb from './PraiseThumb';

// 히어로 아래 '지난 찬양' 줄. 누르면 히어로 자리에서 그 곡이 재생됩니다. 폰에서는 옆으로 밀어서 봅니다.
export default function PraiseStrip({ videos, onSelect, title, headingAs = 'h2' }: { videos: PraiseVideo[]; onSelect: (v: PraiseVideo) => void; title: string; headingAs?: 'h2' | 'h3' }) {
  const t = useTranslations('home');
  const Heading = headingAs;
  return (
    <div className="mt-10 md:mt-14">
      <Heading className="text-base md:text-lg font-extrabold text-[#121110] mb-3 md:mb-4">{title}</Heading>
      <ul className="flex md:grid md:grid-cols-4 gap-3 md:gap-5 md:gap-y-8 overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-2">
        {videos.map((v) => (
          <li key={v.videoId} className="snap-start shrink-0 w-[68%] sm:w-[42%] md:w-auto">
            <button
              type="button"
              onClick={() => {
                onSelect(v);
                document.getElementById('praise-hero-title')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="group w-full text-left"
              aria-label={t('praisePlayAria', { name: v.name })}
            >
              <span className="relative block w-full aspect-video rounded-xl overflow-hidden bg-[#ECE7DC] border border-[#E0DBD0]">
                <PraiseThumb videoId={v.videoId} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute bottom-2 left-2 w-8 h-8 rounded-full bg-[#FFFDF9]/95 text-[#B3350F] flex items-center justify-center shadow" aria-hidden="true">
                  <Play size={14} className="fill-current ml-0.5" />
                </span>
              </span>
              <span className="mt-2 block font-bold text-[15px] text-[#121110] leading-snug line-clamp-1 group-hover:text-t-copper transition-colors">{v.name}</span>
              {(v.scripture || v.subtitle) && (
                <span className="block text-[13px] text-t-soft line-clamp-1">{v.scripture || v.subtitle}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
