'use client';

import { useState } from 'react';
import type { PraiseLink } from '@/types/praise';

// 관리자 '찬양 연결': 곡 페이지에 붙일 음원·악보·가사. 자동으로 못 잇는 것만 저장합니다.
// 가사는 3s3k.org(같은 영상 ID)에 있으면 자동, 악보는 sheets.youtubeId가 같으면 자동.

export type TrackOption = { id: string; albumId: string; label: string };
export type SheetOption = { id: string; label: string; youtubeId?: string };

type Props = {
  videoId: string;
  link: PraiseLink;
  has3s3kLyrics: boolean;
  tracks: TrackOption[];
  sheets: SheetOption[];
  onSave: (videoId: string, link: PraiseLink) => Promise<void>;
};

const field = 'w-full rounded-xl border border-[#E0DBD0] bg-white px-3 py-2.5 text-[15px] text-[#121110]';

export default function PraiseLinkEditor({ videoId, link, has3s3kLyrics, tracks, sheets, onSave }: Props) {
  const autoSheet = sheets.find((s) => s.youtubeId === videoId);
  const [trackKey, setTrackKey] = useState(link.trackId && link.albumId ? `${link.albumId}::${link.trackId}` : '');
  const [sheetId, setSheetId] = useState(link.sheetId ?? '');
  const [lyricsKo, setLyricsKo] = useState(link.lyricsKo ?? '');
  const [lyricsEn, setLyricsEn] = useState(link.lyricsEn ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const [albumId, trackId] = trackKey ? trackKey.split('::') : ['', ''];
      await onSave(videoId, { albumId, trackId, sheetId, lyricsKo, lyricsEn });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-3 rounded-xl bg-[#F5F2EC] border border-[#E0DBD0] p-4 grid gap-4 md:grid-cols-2">
      <label className="block">
        <span className="block text-[13px] font-bold text-[#121110] mb-1">음원</span>
        <select className={field} value={trackKey} onChange={(e) => setTrackKey(e.target.value)}>
          <option value="">연결 안 함</option>
          {tracks.map((tr) => (
            <option key={`${tr.albumId}::${tr.id}`} value={`${tr.albumId}::${tr.id}`}>{tr.label}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="block text-[13px] font-bold text-[#121110] mb-1">
          악보 {autoSheet && !sheetId && <span className="font-medium text-t-soft">(자동 연결: {autoSheet.label})</span>}
        </span>
        <select className={field} value={sheetId} onChange={(e) => setSheetId(e.target.value)}>
          <option value="">{autoSheet ? '자동 연결 그대로' : '연결 안 함'}</option>
          {sheets.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="block text-[13px] font-bold text-[#121110] mb-1">
          한국어 가사 {has3s3kLyrics && !lyricsKo && <span className="font-medium text-t-soft">(3s3k.org 가사 자동 사용 중 · 적으면 이쪽이 먼저)</span>}
        </span>
        <textarea className={`${field} min-h-[140px]`} value={lyricsKo} onChange={(e) => setLyricsKo(e.target.value)} placeholder={has3s3kLyrics ? '비워 두면 3s3k.org 가사를 씁니다' : '가사를 붙여 넣으세요'} />
      </label>
      <label className="block">
        <span className="block text-[13px] font-bold text-[#121110] mb-1">영어 가사 (선택)</span>
        <textarea className={`${field} min-h-[140px]`} value={lyricsEn} onChange={(e) => setLyricsEn(e.target.value)} />
      </label>
      <div className="md:col-span-2 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={saving} className="min-h-[44px] px-6 rounded-full bg-[#B3350F] hover:bg-[#9A2D0C] disabled:opacity-50 text-white font-bold text-[15px]">
          {saving ? '저장 중…' : '연결 저장'}
        </button>
        <a href={`/praise/${videoId}`} target="_blank" rel="noopener noreferrer" className="min-h-[44px] inline-flex items-center text-[15px] font-semibold text-[#B3350F]">곡 페이지 열기 →</a>
      </div>
    </div>
  );
}
