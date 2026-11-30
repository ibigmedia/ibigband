'use client';

import { useState } from 'react';

// 유튜브 썸네일. 고화질(maxresdefault)이 없는 영상은 hqdefault로 바꿔 보여 줍니다.
export default function PraiseThumb({ videoId, className, priority = false }: { videoId: string; className?: string; priority?: boolean }) {
  const [fallback, setFallback] = useState(false);
  const src = `https://i.ytimg.com/vi/${videoId}/${fallback ? 'hqdefault' : 'maxresdefault'}.jpg`;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={1280}
      height={720}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => !fallback && setFallback(true)}
      className={className}
    />
  );
}
