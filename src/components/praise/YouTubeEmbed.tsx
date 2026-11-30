'use client';

import { useEffect, useRef } from 'react';

// 유튜브 영상 재생 칸 (홈·찬양 히어로, 곡 페이지 공용).
// IBIG band 찬양 영상은 화면 안에 가사 자막이 이미 들어 있어서, 유튜브 자막(CC)은 기본으로 끕니다.
// 퍼가기 주소에는 '자막 끄기' 설정이 없으므로, 재생이 시작되면 플레이어에 자막 모듈을 내리라는 명령을 보냅니다.
// 그 뒤 방문자가 CC 버튼으로 직접 켜는 것은 막지 않습니다.
const ORIGIN = 'https://www.youtube-nocookie.com';

export default function YouTubeEmbed({ videoId, title, className = '' }: { videoId: string; title: string; className?: string }) {
  const ref = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    let done = false;
    const post = (msg: object) => frame.contentWindow?.postMessage(JSON.stringify(msg), ORIGIN);
    const captionsOff = () => post({ event: 'command', func: 'unloadModule', args: ['captions'] });

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== ORIGIN || e.source !== frame.contentWindow || done) return;
      let data: { event?: string; info?: unknown } | null = null;
      try {
        data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      const state = data?.event === 'onStateChange' ? data.info : (data?.info as { playerState?: number } | undefined)?.playerState;
      if (state === 1) {
        // 재생 시작: 자막을 내리고, 플레이어가 늦게 불러오는 경우를 위해 한 번 더
        done = true;
        captionsOff();
        window.setTimeout(captionsOff, 1200);
      }
    };
    // 플레이어 상태를 받겠다고 알림 (불러오는 중엔 메시지를 못 받으므로 몇 번 반복)
    const listen = () => post({ event: 'listening', id: videoId, channel: 'widget' });
    const timers = [300, 1000, 2500].map((t) => window.setTimeout(listen, t));
    window.addEventListener('message', onMessage);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('message', onMessage);
    };
  }, [videoId]);

  return (
    <iframe
      ref={ref}
      src={`${ORIGIN}/embed/${videoId}?autoplay=1&rel=0&playsinline=1&cc_load_policy=0&iv_load_policy=3&enablejsapi=1`}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      className={className}
    />
  );
}
