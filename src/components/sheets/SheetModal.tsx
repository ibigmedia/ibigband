'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { PlayCircle, Download, X, Lock } from 'lucide-react';
import { useMusicStore } from '@/store/useMusicStore';
import { MusicAlbum } from '@/types/music';
import { getDocById } from '@/lib/firebase/firestore';
import { Sheet } from '@/types/sheet';
import FavoriteButton from '@/components/sheets/FavoriteButton';
import SheetPages from '@/components/sheets/SheetPages';
import { useAuth } from '@/lib/firebase/auth';
import SheetPurchaseModal from '@/components/sheets/SheetPurchaseModal';
import { PREMIUM_MONTHLY_PRICE_USD, SHEET_UNLOCK_VALID_DAYS } from '@/lib/pricing';
import { hasBandPreview, splitSheetKeys } from '@/lib/sheets/keys';

interface SheetModalProps {
  sheet: Sheet;
  onClose: () => void;
}

const PRIMARY_BUTTON =
  'w-full min-h-[48px] px-5 rounded-full bg-[#B3350F] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 hover:bg-[#8F2A0C] transition-colors disabled:opacity-50';
const SECONDARY_BUTTON =
  'w-full min-h-[44px] px-5 rounded-full border border-[#E0DBD0] bg-[#FFFDF9] text-[#121110] font-medium text-sm inline-flex items-center justify-center gap-2 hover:bg-[#ECE7DC] transition-colors';

/** 악보 창: 키를 고르면 그 키 악보만 크게 보이고, 그 키만 내려받는다. */
export default function SheetModal({ sheet, onClose }: SheetModalProps) {
  const router = useRouter();
  const { user, userData } = useAuth();
  const tx = useTranslations('sheets');

  const keys = splitSheetKeys(sheet.key);
  const hasKeyChoice = keys.length > 1;
  const bandPreview = hasBandPreview(sheet.key) && Boolean(sheet.thumbnailUrl);
  const [showBand, setShowBand] = useState(false);
  const [keyIndex, setKeyIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isPurchaseOpen, setIsPurchaseOpen] = useState(false);

  // 프리미엄 접근 가능 조건: 로그인 + (프리미엄 결제 || 밴드멤버 이상 || 관리자)
  const canAccessPremium = Boolean(
    user && (
      userData?.isPremium ||
      userData?.grade === 'member' ||
      userData?.grade === 'admin' ||
      userData?.role === 'admin'
    )
  );
  // 미리보기는 비로그인 게스트만 부분 잠금(아래쪽을 흐리게), PDF는 프리미엄 권한이 없으면 모두 잠금
  const isPreviewLocked = Boolean(sheet.isPremiumOnly) && !user;
  const isPdfLocked = Boolean(sheet.isPremiumOnly) && !canAccessPremium;
  const lockReason: 'login' | 'upgrade' = !user ? 'login' : 'upgrade';
  // 시트별 단발 구매 가격 (관리자가 sheet.price 설정 시 그것 우선, 아니면 디폴트 $3)
  const unlockPrice = sheet.price && sheet.price !== '0' ? `$${sheet.price}` : '$3';
  const hasPdf = Boolean(sheet.pdfUrl || sheet.hasPdf);

  // 창이 열려 있는 동안 뒤 화면이 같이 움직이지 않게 하고, Esc 로 닫는다
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPurchaseOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, isPurchaseOpen]);

  const getToken = useCallback(async () => {
    if (!user) return null;
    try {
      return await user.getIdToken();
    } catch (e) {
      console.warn('ID 토큰 발급 실패:', e);
      return null;
    }
  }, [user]);

  const keyQuery = hasKeyChoice ? `key=${keyIndex + 1}` : 'download=1';
  const fileUrl = (query: string) => `/api/sheets/${sheet.id}/file?${query}`;

  // 프리미엄 악보는 로그인 확인이 필요해서 주소 링크 대신 토큰을 실어 받는다
  const downloadWithToken = async (query: string) => {
    try {
      const token = await getToken();
      const res = await fetch(fileUrl(query), {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        cache: 'no-store',
      });
      if (!res.ok) {
        if (res.status === 403) alert(user ? tx('alertNeedPremium') : tx('alertNeedLogin'));
        else if (res.status === 404) alert(tx('alertNoFile'));
        else if (res.status === 422) alert(tx('alertKeySplit'));
        else alert(tx('alertDownloadFailed'));
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      const suffix = query.startsWith('key=') ? ` (${keys[keyIndex]} Key)` : '';
      link.href = url;
      link.download = `${sheet.title}${suffix}.pdf`;
      link.click();
      recordDownload(query);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      console.error('다운로드 요청 실패:', e);
      alert(tx('alertDownloadFailed'));
    }
  };

  const handlePlayLinkedMusic = async (albumId: string, trackId: string) => {
    try {
      const album = await getDocById<MusicAlbum>('albums', albumId);
      if (album) {
        useMusicStore.getState().openAlbumModal(album, 'ko');
        const track = album.tracks?.find(tk => tk.id === trackId) || album.tracks?.[0];
        if (track) {
          useMusicStore.getState().setActiveTrack(track);
          useMusicStore.getState().setIsPlaying(true);
        }
      }
    } catch (e) {
      console.error(e);
      alert(tx('loadMusicFailed'));
    }
  };

  // 내려받기 기록: 곡별 다운로드 수(사이트 데이터)와 구글 애널리틱스 이벤트
  const recordDownload = (query: string) => {
    const keyName = query.startsWith('key=') ? keys[keyIndex] : '전체';
    try {
      const body = new Blob([JSON.stringify({ key: keyName })], { type: 'application/json' });
      const url = `/api/sheets/${sheet.id}/downloaded`;
      if (!navigator.sendBeacon?.(url, body)) fetch(url, { method: 'POST', body, keepalive: true }).catch(() => {});
      const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
      gtag?.('event', 'sheet_download', { sheet_id: sheet.id, sheet_title: sheet.title, sheet_key: keyName });
    } catch (e) {
      console.warn('다운로드 기록 실패:', e);
    }
  };

  const downloadLabel = hasKeyChoice ? tx('downloadKey', { key: keys[keyIndex] }) : tx('downloadPdf');

  const downloadAction = (query: string, label: React.ReactNode, className: string) =>
    sheet.isPremiumOnly || query.startsWith('key=') ? (
      <button type="button" onClick={() => downloadWithToken(query)} className={className}>{label}</button>
    ) : (
      <a href={fileUrl(query)} onClick={() => recordDownload(query)} className={className}>{label}</a>
    );

  const mainAction = showBand ? (
    <p className="py-2.5 px-4 text-center text-sm text-t-muted">{tx('bandPreviewNote')}</p>
  ) : isPdfLocked ? (
    <button
      type="button"
      onClick={() => {
        if (lockReason === 'login') { onClose(); router.push('/auth'); return; }
        setIsPurchaseOpen(true);
      }}
      className={PRIMARY_BUTTON}
    >
      <Lock className="w-4 h-4" /> {lockReason === 'login' ? tx('loginThenPay') : tx('unlockWithPrice', { price: unlockPrice })}
    </button>
  ) : hasPdf ? (
    downloadAction(keyQuery, <><Download className="w-[18px] h-[18px]" /> {downloadLabel}</>, PRIMARY_BUTTON)
  ) : (
    <button type="button" disabled className={PRIMARY_BUTTON}>{tx('preparing')}</button>
  );

  const details = [sheet.artistId, Number(sheet.bpm) > 0 ? `${sheet.bpm} BPM` : '', keys.length === 1 ? tx('keyLabel', { key: keys[0] }) : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center lg:p-6" onClick={(e) => e.stopPropagation()}>
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={sheet.title}
        className="relative bg-[#F5F2EC] text-[#121110] w-full h-dvh lg:h-[92vh] lg:max-w-6xl lg:rounded-3xl overflow-hidden shadow-2xl flex flex-col"
      >
        {/* 제목 */}
        <div className="flex items-center gap-1 pl-4 lg:pl-6 pr-2 lg:pr-4 py-2 lg:py-3 shrink-0">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl lg:text-2xl font-handwriting leading-tight truncate">{sheet.title}</h2>
            {details && <p className="text-[13px] text-t-soft truncate">{details}</p>}
          </div>
          <FavoriteButton sheet={sheet} size={22} className="w-11 h-11 flex items-center justify-center shrink-0" />
          <button
            type="button"
            onClick={onClose}
            aria-label={tx('close')}
            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 hover:bg-[#ECE7DC] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 키 고르기 — 악보를 내려도 늘 보이게 위에 고정 */}
        {(hasKeyChoice || bandPreview) && !isPdfLocked && (
          <div className="px-4 lg:px-6 pb-3 shrink-0 flex items-center gap-3">
            <span className="hidden sm:block text-sm font-bold shrink-0">{tx('pickKey')}</span>
            <div role="group" aria-label={tx('pickKey')} className="flex flex-wrap gap-2">
              {keys.map((key, i) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={!showBand && i === keyIndex}
                  aria-label={tx('keyLabel', { key })}
                  onClick={() => { setShowBand(false); setKeyIndex(i); scrollRef.current?.scrollTo({ top: 0 }); }}
                  className={`min-w-[46px] h-11 px-3 rounded-full text-base font-bold transition-colors ${
                    !showBand && i === keyIndex
                      ? 'bg-[#121110] text-white'
                      : 'bg-[#FFFDF9] border border-[#E0DBD0] text-[#121110] hover:bg-[#ECE7DC]'
                  }`}
                >
                  {key}
                </button>
              ))}
              {bandPreview && (
                <button
                  type="button"
                  aria-pressed={showBand}
                  onClick={() => { setShowBand(true); scrollRef.current?.scrollTo({ top: 0 }); }}
                  className={`h-11 px-4 rounded-full text-base font-bold transition-colors ${
                    showBand
                      ? 'bg-[#121110] text-white'
                      : 'bg-[#FFFDF9] border border-[#E0DBD0] text-[#121110] hover:bg-[#ECE7DC]'
                  }`}
                >
                  {tx('bandPreview')}
                </button>
              )}
            </div>
          </div>
        )}

        <div ref={scrollRef} className="overflow-y-auto flex-1 border-t border-[#E0DBD0]">
          <div className="p-3 lg:p-6 flex flex-col lg:flex-row gap-5 lg:gap-6">
            {/* 악보 */}
            <div className="w-full lg:flex-1 min-w-0">
              {!showBand && !isPdfLocked && hasPdf ? (
                <SheetPages
                  sheetId={sheet.id}
                  title={sheet.title}
                  keyCount={keys.length}
                  keyIndex={keyIndex}
                  getToken={getToken}
                />
              ) : sheet.thumbnailUrl ? (
                <div className="relative rounded-lg overflow-hidden border border-[#E0DBD0] bg-white">
                  <Image
                    src={sheet.thumbnailUrl}
                    alt={sheet.title}
                    width={1240}
                    height={1754}
                    sizes="(max-width: 1024px) 100vw, 800px"
                    quality={85}
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    style={{ WebkitTouchCallout: 'none' } as React.CSSProperties}
                    className="block w-full h-auto select-none"
                  />
                  {isPreviewLocked && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backdropFilter: 'blur(7px)',
                        WebkitBackdropFilter: 'blur(7px)',
                        maskImage: 'linear-gradient(to bottom, transparent 40%, black 78%)',
                        WebkitMaskImage: 'linear-gradient(to bottom, transparent 40%, black 78%)',
                      } as React.CSSProperties}
                    />
                  )}
                </div>
              ) : null}
            </div>

            {/* 내려받기 · 영상 · 음원 */}
            <div className="w-full lg:w-[300px] shrink-0 space-y-4">
              <div className="space-y-2">
                <div className="hidden lg:block">{mainAction}</div>
                {hasKeyChoice && hasPdf && !isPdfLocked && !showBand &&
                  downloadAction('download=1', tx('downloadAllKeys'), SECONDARY_BUTTON)}
              </div>

              {isPdfLocked && (
                <div className="rounded-2xl border border-[#E0DBD0] bg-[#FFFDF9] p-4">
                  <h3 className="font-bold mb-1 flex items-center gap-2"><Lock className="w-4 h-4 text-t-gold" /> {tx('premiumOnlyTitle')}</h3>
                  <p className="text-sm text-t-muted leading-relaxed mb-3">
                    {lockReason === 'login'
                          ? tx.rich('lockLoginText', {
                              b: (chunks) => <strong className="text-[#121110]">{chunks}</strong>,
                              gold: (chunks) => <strong className="text-t-gold">{chunks}</strong>,
                              price: unlockPrice,
                              days: SHEET_UNLOCK_VALID_DAYS,
                            })
                          : tx.rich('lockUpgradeText', {
                              gold: (chunks) => <strong className="text-t-gold">{chunks}</strong>,
                              price: unlockPrice,
                              days: SHEET_UNLOCK_VALID_DAYS,
                              monthly: PREMIUM_MONTHLY_PRICE_USD,
                            })}
                  </p>
                  <button type="button" onClick={() => { onClose(); router.push('/premium'); }} className={SECONDARY_BUTTON}>
                    {lockReason === 'login' ? tx('learnMembership') : tx('monthlyMembership', { monthly: PREMIUM_MONTHLY_PRICE_USD })}
                  </button>
                </div>
              )}

              {sheet.youtubeId && (
                <div className="aspect-video w-full relative rounded-2xl overflow-hidden bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${sheet.youtubeId}?playsinline=1&rel=0`}
                    title={tx('videoPreview')}
                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full border-0"
                  />
                </div>
              )}

              {/* 음원 듣기 — 잠금 무관 누구나 재생 가능, 다운로드 없음 */}
              {sheet.audioUrl && (
                <div>
                  <h3 className="text-sm font-bold mb-2">{tx('audioListen')}</h3>
                  <audio
                    controls
                    src={sheet.audioUrl}
                    className="w-full h-11"
                    controlsList="nodownload noplaybackrate"
                    onContextMenu={(e) => e.preventDefault()}
                  />
                </div>
              )}

              {sheet.albumId && sheet.trackId && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    handlePlayLinkedMusic(sheet.albumId!, sheet.trackId!);
                  }}
                  className={SECONDARY_BUTTON}
                >
                  <PlayCircle className="w-[18px] h-[18px] text-t-gold" /> {tx('playLinkedAudio')}
                </button>
              )}

              {sheet.moodTags && sheet.moodTags.length > 0 && (
                <p className="text-[13px] text-t-soft">{sheet.moodTags.map((tag) => `#${tag.trim()}`).join(' ')}</p>
              )}
            </div>
          </div>
        </div>

        {/* 휴대폰: 내려받기 단추를 엄지 닿는 아래에 고정 */}
        <div className="lg:hidden shrink-0 border-t border-[#E0DBD0] bg-[#FFFDF9] px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
          {mainAction}
        </div>
      </div>

      <SheetPurchaseModal
        isOpen={isPurchaseOpen}
        onClose={() => setIsPurchaseOpen(false)}
        sheetId={sheet.id}
        sheetTitle={sheet.title}
        onPurchased={() => downloadWithToken(keyQuery)}
      />
    </div>
  );
}
