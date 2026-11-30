"use client";

import { useCallback, useEffect, useState } from 'react';
import { Pin, PinOff, EyeOff, Eye, RefreshCw, ExternalLink, Link2 } from 'lucide-react';
import PraiseLinkEditor, { type SheetOption, type TrackOption } from '@/components/praise/PraiseLinkEditor';
import { auth } from '@/lib/firebase/config';
import { useAuth } from '@/lib/firebase/auth';
import type { PraiseHeroSettings, PraiseLink, PraiseVideo } from '@/types/praise';

// 찬양 히어로 관리: 연결된 유튜브 찬양 재생목록들에서 읽은 곡을 보고, 히어로에 고정·숨기기·지금 새로고침.
// 새 곡은 여기서 등록하지 않습니다. 유튜브 재생목록에 넣으면 15분 안에 저절로 나타납니다.
// '찬양 연결'에서는 곡 페이지(/praise/[영상 ID])에 붙일 음원·악보·가사를 고릅니다(Firestore praiseLinks).

type FeedResponse = {
  playlists: { id: string; instrumental: boolean }[];
  videos: PraiseVideo[];
  settings: PraiseHeroSettings;
  links: Record<string, PraiseLink>;
  lyricsIds: string[];
  trackLyricsIds: string[];
};

async function call(method: 'GET' | 'POST', body?: object): Promise<FeedResponse | { ok: boolean }> {
  const idToken = await auth.currentUser?.getIdToken();
  const res = await fetch('/api/admin/praise', {
    method,
    headers: { 'Content-Type': 'application/json', ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '요청에 실패했습니다.');
  return data;
}

export default function AdminPraisePage() {
  const { user } = useAuth();
  const [data, setData] = useState<FeedResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [tracks, setTracks] = useState<TrackOption[]>([]);
  const [sheets, setSheets] = useState<SheetOption[]>([]);

  const load = useCallback(async () => {
    try {
      setData((await call('GET')) as FeedResponse);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '불러오지 못했습니다.');
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  // 연결할 음원·악보 목록 (기존 공개 API 그대로 사용)
  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const idToken = await auth.currentUser?.getIdToken();
        const [tr, sh] = await Promise.all([
          fetch('/api/tracks').then((r) => r.json()),
          fetch('/api/sheets/list?limit=500', { headers: idToken ? { Authorization: `Bearer ${idToken}` } : {} }).then((r) => r.json()),
        ]);
        const trackList = (Array.isArray(tr) ? tr : tr.tracks ?? []) as { id: string; albumId: string; title: string; albumTitle?: string }[];
        setTracks(trackList.map((t) => ({ id: t.id, albumId: t.albumId, label: `${t.title.normalize('NFC')}${t.albumTitle ? ` — ${t.albumTitle.normalize('NFC')}` : ''}` })));
        const sheetList = (sh.sheets ?? []) as { id: string; title: string; key?: string; youtubeId?: string }[];
        setSheets(sheetList.map((s) => ({ id: s.id, youtubeId: s.youtubeId, label: `${s.title.normalize('NFC')}${s.key ? ` (${s.key})` : ''}` })));
      } catch (e) {
        console.error('음원·악보 목록 읽기 실패:', e);
      }
    })();
  }, [user]);

  const saveLink = async (videoId: string, link: PraiseLink) => {
    setMessage(null);
    try {
      await call('POST', { action: 'link', videoId, link });
      await load();
      setMessage('연결을 저장했어요. 곡 페이지에 바로 반영돼요.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '저장하지 못했습니다.');
    }
  };

  const act = async (action: string, videoId?: string) => {
    setBusy(action + (videoId ?? ''));
    setMessage(null);
    try {
      await call('POST', { action, videoId });
      await load();
      setMessage(action === 'refresh' ? '새로고침했어요. 홈을 다시 열면 바뀐 내용이 보여요.' : '저장했어요. 홈에 바로 반영돼요.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '실패했습니다.');
    } finally {
      setBusy(null);
    }
  };

  const settings = data?.settings;
  const hidden = new Set(settings?.hiddenVideoIds ?? []);
  const visible = (data?.videos ?? []).filter((v) => !hidden.has(v.videoId));
  const heroId = (settings?.pinnedVideoId && visible.some((v) => v.videoId === settings.pinnedVideoId))
    ? settings.pinnedVideoId
    : visible[0]?.videoId;

  return (
    <div className="max-w-5xl">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#121110] mb-2">찬양 히어로</h1>
          <p className="text-t-muted text-[15px] leading-relaxed max-w-2xl">
            연결된 찬양 재생목록({data?.playlists.length ?? 0}개) 중 어디든 곡을 넣으면 15분 안에 홈 맨 위에 저절로 올라와요. 연주곡은 히어로에는 나오지만 &lsquo;지난 찬양&rsquo; 줄에서는 빠져요. 여기서는 특정 곡을 히어로에 고정하거나, 홈에서 숨길 수 있어요.
          </p>
        </div>
        <button
          type="button"
          onClick={() => act('refresh')}
          disabled={!!busy || !data?.playlists.length}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 bg-[#B3350F] hover:bg-[#9A2D0C] disabled:opacity-50 text-white px-5 rounded-full font-bold text-[15px] shrink-0"
        >
          <RefreshCw size={16} className={busy === 'refresh' ? 'animate-spin' : ''} aria-hidden="true" /> 지금 새로고침
        </button>
      </div>

      {message && <p role="status" className="mb-6 rounded-xl bg-[#FFFDF9] border border-[#E0DBD0] px-4 py-3 text-[15px] text-[#121110]">{message}</p>}

      {data && data.playlists.length === 0 && (
        <div className="rounded-ibig bg-[#FFFDF9] border border-[#E0DBD0] p-6 text-[15px] text-t-muted leading-relaxed">
          아직 찬양 재생목록이 연결되지 않았어요. Vercel 환경값 <code className="font-mono text-[#121110]">YOUTUBE_PRAISE_PLAYLIST_ID</code>에 재생목록 주소를 넣으면 켜져요(여러 개는 쉼표로). 그 전까지 홈은 기존 소개 화면을 보여 줘요.
        </div>
      )}

      {data && data.playlists.length > 0 && data.videos.length === 0 && (
        <div className="rounded-ibig bg-[#FFFDF9] border border-[#E0DBD0] p-6 text-[15px] text-t-muted">
          재생목록에서 곡을 읽지 못했어요. 재생목록이 &lsquo;공개&rsquo;인지, 곡이 들어 있는지 확인해 주세요.
        </div>
      )}

      {!data && !message && <p className="text-t-muted">불러오는 중…</p>}

      <ul className="space-y-3">
        {data?.videos.map((v) => {
          const isHidden = hidden.has(v.videoId);
          const isPinned = settings?.pinnedVideoId === v.videoId;
          const isHero = v.videoId === heroId;
          return (
            <li key={v.videoId} className={`rounded-ibig border p-3 sm:p-4 ${isHero ? 'bg-[#FFFDF9] border-[#E8481C]' : 'bg-[#FFFDF9] border-[#E0DBD0]'}`}>
              <div className={`flex flex-col sm:flex-row gap-4 ${isHidden ? 'opacity-60' : ''}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`} alt="" width={320} height={180} className="w-full sm:w-44 aspect-video object-cover rounded-lg bg-[#ECE7DC] shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  {isHero && <span className="text-[12px] font-bold bg-[#E8481C] text-[#121110] rounded-full px-2.5 py-0.5">지금 히어로</span>}
                  {isPinned && <span className="text-[12px] font-bold bg-[#ECE7DC] text-[#121110] rounded-full px-2.5 py-0.5">고정됨</span>}
                  {v.instrumental && <span className="text-[12px] font-bold bg-[#ECE7DC] text-[#121110] rounded-full px-2.5 py-0.5">연주곡</span>}
                  {isHidden && <span className="text-[12px] font-bold bg-[#ECE7DC] text-[#121110] rounded-full px-2.5 py-0.5">숨김</span>}
                  {(() => {
                    const l = data.links[v.videoId] ?? {};
                    // 곡 페이지와 같은 순서: 직접 입력 → 3s3k.org → 연결한 음원에 든 가사
                    const lyr = l.lyricsKo || l.lyricsEn ? '있음(직접)'
                      : data.lyricsIds.includes(v.videoId) ? '있음(3s3k)'
                      : data.trackLyricsIds.includes(v.videoId) ? '있음(음원)' : '';
                    const sheet = l.sheetId || sheets.some((s) => s.youtubeId === v.videoId);
                    return (
                      <span className="text-[12px] text-t-soft">
                        가사 {lyr || '없음'} · 음원 {l.trackId ? '연결' : '없음'} · 악보 {sheet ? '연결' : '없음'}
                      </span>
                    );
                  })()}
                  <span className="text-[13px] text-t-soft">{v.publishedAt.slice(0, 10)}</span>
                </div>
                <p className="font-bold text-[#121110] text-[17px] leading-snug">{v.name}</p>
                <p className="text-[13px] text-t-soft truncate">{v.title}</p>
              </div>
              <div className="flex flex-wrap sm:flex-col gap-2 sm:w-36 shrink-0">
                {isPinned ? (
                  <button type="button" disabled={!!busy} onClick={() => act('unpin', v.videoId)} className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#121110]/20 text-[14px] font-semibold text-[#121110] hover:bg-[#121110]/5 disabled:opacity-50">
                    <PinOff size={15} aria-hidden="true" /> 고정 풀기
                  </button>
                ) : (
                  <button type="button" disabled={!!busy || isHidden} onClick={() => act('pin', v.videoId)} className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#121110]/20 text-[14px] font-semibold text-[#121110] hover:bg-[#121110]/5 disabled:opacity-50">
                    <Pin size={15} aria-hidden="true" /> 히어로 고정
                  </button>
                )}
                <button type="button" disabled={!!busy} onClick={() => act(isHidden ? 'show' : 'hide', v.videoId)} className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#121110]/20 text-[14px] font-semibold text-[#121110] hover:bg-[#121110]/5 disabled:opacity-50">
                  {isHidden ? <><Eye size={15} aria-hidden="true" /> 다시 보이기</> : <><EyeOff size={15} aria-hidden="true" /> 홈에서 숨기기</>}
                </button>
                <a href={`https://youtu.be/${v.videoId}`} target="_blank" rel="noopener noreferrer" className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 text-[14px] font-semibold text-[#B3350F]">
                  유튜브 <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenId(openId === v.videoId ? null : v.videoId)}
                aria-expanded={openId === v.videoId}
                className="mt-3 min-h-[44px] inline-flex items-center gap-1.5 text-[14px] font-bold text-[#B3350F]"
              >
                <Link2 size={15} aria-hidden="true" /> 찬양 연결 {openId === v.videoId ? '닫기' : '(가사·음원·악보)'}
              </button>
              {openId === v.videoId && (
                <PraiseLinkEditor
                  key={`${v.videoId}-${data.links[v.videoId]?.updatedAt ?? 0}`}
                  videoId={v.videoId}
                  link={data.links[v.videoId] ?? {}}
                  has3s3kLyrics={data.lyricsIds.includes(v.videoId)}
                  tracks={tracks}
                  sheets={sheets}
                  onSave={saveLink}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
