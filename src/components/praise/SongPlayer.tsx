'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Play } from 'lucide-react';
import { useMusicStore } from '@/store/useMusicStore';
import PraiseThumb from '@/components/home/PraiseThumb';

// 곡 페이지 영상: 사진을 누르면 그 자리에서 재생(소리 자동 재생 없음), 음악 플레이어는 잠시 멈춤
export default function SongPlayer({ videoId, title, name }: { videoId: string; title: string; name: string }) {
  const t = useTranslations('home');
  const [playing, setPlaying] = useState(false);
  return (
    <div className="relative w-full aspect-video rounded-ibig overflow-hidden bg-[#121110] border border-[#E0DBD0] shadow-[0_12px_40px_rgba(18,17,16,0.10)]">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 w-full h-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            useMusicStore.getState().setIsPlaying(false);
            setPlaying(true);
          }}
          className="group absolute inset-0 w-full h-full"
          aria-label={t('praisePlayAria', { name })}
        >
          <PraiseThumb videoId={videoId} priority className="absolute inset-0 w-full h-full object-cover" />
          <span className="absolute inset-0 bg-[#121110]/10 group-hover:bg-[#121110]/20 transition-colors" aria-hidden="true" />
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <span className="w-16 h-16 md:w-24 md:h-24 rounded-full bg-[#FFFDF9]/95 text-[#B3350F] flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:scale-105">
              <Play className="w-7 h-7 md:w-10 md:h-10 fill-current ml-1" />
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
