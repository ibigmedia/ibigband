"use client";

import dynamic from 'next/dynamic';

// 연주 화면은 브라우저에 저장한 셋리스트를 읽으므로 브라우저에서만 그린다
const PlayMode = dynamic(() => import('@/components/setlist/PlayMode'), { ssr: false });

export default function PlayPage() {
  return <PlayMode />;
}
