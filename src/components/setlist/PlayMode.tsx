"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { X, ListMusic, Maximize, Minimize, ExternalLink } from 'lucide-react';
import { PLAY_STORAGE_KEY, type PlaySong } from '@/lib/setlist/play';
import { splitSheetKeys, pagesForKey } from '@/lib/sheets/keys';

const KEY_PICK_STORAGE = 'ibigband_play_keys';

// --- 한 장(쪽) 단위 ---
type Source =
  | { kind: 'pdf'; doc: PDFDocumentProxy }
  | { kind: 'img'; src: string }
  | { kind: 'error'; url: string };

interface Sheet {
  song: number;      // 셋리스트에서 몇 번째 곡인지 (0부터)
  page: number;      // 그 곡(고른 키)에서 몇 번째 쪽인지 (0부터)
  count: number;     // 그 곡(고른 키)의 쪽 수
  pdfPage: number;   // PDF 안의 실제 쪽 번호 (1부터)
  keyLabel?: string; // 고른 키 (여러 키가 든 악보만)
  source: Source;
}

/** 곡마다 고른 키의 쪽만 골라 한 줄로 잇는다 */
function buildSheets(sources: (Source | null)[], songs: PlaySong[], keyPick: Record<string, number>): Sheet[] {
  const list: Sheet[] = [];
  sources.forEach((source, song) => {
    if (!source) return;
    const total = source.kind === 'pdf' ? source.doc.numPages : 1;
    const keys = splitSheetKeys(songs[song].keys);
    const keyIndex = Math.min(keyPick[songs[song].title] ?? 0, Math.max(keys.length - 1, 0));
    const pages = pagesForKey(total, keys.length, keyIndex) ?? Array.from({ length: total }, (_, i) => i);
    const keyLabel = pages.length < total ? keys[keyIndex] : undefined;
    pages.forEach((p, i) => list.push({ song, page: i, count: pages.length, pdfPage: p + 1, keyLabel, source }));
  });
  return list;
}

function readKeyPick(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY_PICK_STORAGE) || '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

// 오래된 아이패드에서도 열리도록 pdf.js legacy 판을 쓴다 (SheetPages와 같은 방식)
async function loadPdfjs() {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();
  return pdfjs;
}

/** 악보 파일 하나를 받아 PDF인지 이미지인지 가려서 연다 */
async function loadSource(url: string): Promise<Source> {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`응답 ${res.status}`);
    const blob = await res.blob();
    const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46; // %PDF
    if (!isPdf) {
      if (blob.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|bmp)$/i.test(decodeURIComponent(new URL(url).pathname))) {
        return { kind: 'img', src: URL.createObjectURL(blob) };
      }
      throw new Error('PDF나 이미지가 아닙니다');
    }
    const pdfjs = await loadPdfjs();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
    return { kind: 'pdf', doc };
  } catch (e) {
    console.error('악보 열기 실패:', url, e);
    return { kind: 'error', url };
  }
}

function readSongs(): PlaySong[] {
  try {
    const raw = localStorage.getItem(PLAY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PlaySong[]) : [];
  } catch {
    return [];
  }
}

export default function PlayMode() {
  const [songs] = useState<PlaySong[]>(readSongs);
  const [sources, setSources] = useState<(Source | null)[] | null>(null);
  const [keyPick, setKeyPick] = useState<Record<string, number>>(readKeyPick);
  const sheets = useMemo(() => (sources ? buildSheets(sources, songs, keyPick) : []), [sources, songs, keyPick]);
  const [loaded, setLoaded] = useState(0);
  const [current, setCurrent] = useState(0);
  const [showMenu, setShowMenu] = useState(false);
  const [showList, setShowList] = useState(false);
  const [showHelp, setShowHelp] = useState(true);
  const [songToast, setSongToast] = useState<string | null>(null);
  const [isFull, setIsFull] = useState(false);
  const [canFull] = useState(() => !!document.fullscreenEnabled);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  // 1) 전체 화면 상태와 첫 안내
  useEffect(() => {
    const onFull = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFull);
    const helpTimer = setTimeout(() => setShowHelp(false), 4000);
    return () => {
      document.removeEventListener('fullscreenchange', onFull);
      clearTimeout(helpTimer);
    };
  }, []);

  // 2) 악보 파일을 모두 미리 받아 둔다 (연주 중에 기다리지 않게)
  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];
    const docs: PDFDocumentProxy[] = [];
    (async () => {
      const sources = await Promise.all(
        songs.map(async (s) => {
          if (!s.fileUrl) return null;
          const src = await loadSource(s.fileUrl);
          if (src.kind === 'img') objectUrls.push(src.src);
          if (src.kind === 'pdf') docs.push(src.doc);
          if (!cancelled) setLoaded((n) => n + 1);
          return src;
        })
      );
      if (cancelled) return;
      setSources(sources);
    })();
    return () => {
      cancelled = true;
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
      docs.forEach((d) => void d.destroy());
    };
  }, [songs]);

  // 3) 악보 칸 크기 재기 (돌리거나 창 크기를 바꾸면 다시 맞춘다)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setStage({ w: Math.floor(width), h: Math.floor(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [sheets.length]);

  // 4) 연주하는 동안 화면이 꺼지지 않게
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const request = async () => {
      try {
        lock = (await navigator.wakeLock?.request('screen')) ?? null;
      } catch {
        // 지원하지 않는 기기는 그냥 넘어간다
      }
    };
    void request();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void request();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, []);

  // --- 넘기기 ---
  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= sheets.length) return;
      if (sheets[index].song !== sheets[current]?.song) {
        const s = sheets[index];
        setSongToast(`${songs[s.song]?.title ?? ''}${s.keyLabel ? ` · ${s.keyLabel}` : ''}`);
      }
      setCurrent(index);
      setShowHelp(false);
    },
    [sheets, songs, current]
  );
  const next = useCallback(() => goTo(current + 1), [current, goTo]);
  const prev = useCallback(() => goTo(current - 1), [current, goTo]);

  // 키를 바꾸면 그 곡 첫 장으로 간다
  const chooseKey = (song: number, keyIndex: number) => {
    if (!sources) return;
    const pick = { ...keyPick, [songs[song].title]: keyIndex };
    localStorage.setItem(KEY_PICK_STORAGE, JSON.stringify(pick));
    const nextSheets = buildSheets(sources, songs, pick);
    setKeyPick(pick);
    setCurrent(Math.max(0, nextSheets.findIndex((s) => s.song === song)));
  };

  const goToSong = (song: number) => {
    const idx = sheets.findIndex((s) => s.song === song);
    if (idx >= 0) goTo(idx);
    setShowList(false);
    setShowMenu(false);
  };

  // 곡이 바뀌면 제목을 잠깐 보여 준다
  useEffect(() => {
    if (!songToast) return;
    const t = setTimeout(() => setSongToast(null), 1500);
    return () => clearTimeout(t);
  }, [songToast]);

  // 키보드와 블루투스 페달 (페달은 화살표·PageDown 키를 보낸다)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': case 'Enter':
          e.preventDefault(); next(); break;
        case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace':
          e.preventDefault(); prev(); break;
        case 'Home':
          e.preventDefault(); goTo(0); break;
        case 'End':
          e.preventDefault(); goTo(sheets.length - 1); break;
        case 'Escape':
          setShowList(false); setShowMenu(false); break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, goTo, sheets.length]);

  // 손가락: 밀면 넘기고, 누르면 자리에 따라 (왼쪽 = 앞 장, 가운데 = 메뉴, 오른쪽 = 다음 장)
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    pointerStart.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next(); else prev();
      return;
    }
    if (Math.abs(dx) > 15 || Math.abs(dy) > 15) return;
    if (showList) { setShowList(false); return; }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    if (x < 0.3) prev();
    else if (x > 0.7) next();
    else setShowMenu((m) => !m);
  };

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.();
    else void document.documentElement.requestFullscreen?.();
  };

  const close = () => {
    window.close();
    // 직접 연 탭이면 닫히지 않으므로 셋리스트로 돌아간다
    setTimeout(() => { window.location.href = '/setlist'; }, 150);
  };

  const sheetSongs = useMemo(() => new Set(sheets.map((s) => s.song)), [sheets]);
  const sheet = sheets[current];
  const song = sheet ? songs[sheet.song] : undefined;
  const songKeys = song ? splitSheetKeys(song.keys) : [];

  // --- 빈 상태·불러오는 중 ---
  const fileCount = songs.filter((s) => s.fileUrl).length;
  if (fileCount === 0) {
    return (
      <Center>
        <p className="text-lg font-bold text-[#121110]">연주할 악보가 없습니다</p>
        <p className="text-sm text-t-muted mt-2">셋리스트에서 [연주 모드]를 눌러 열어 주세요.</p>
        <button onClick={close} className="mt-6 px-5 py-2.5 rounded-xl bg-[#B3350F] text-white text-sm font-bold">셋리스트로</button>
      </Center>
    );
  }
  if (!sources) {
    return (
      <Center>
        <span className="w-8 h-8 rounded-full border-2 border-[#E8481C] border-t-transparent animate-spin" />
        <p className="text-sm text-t-muted mt-4">악보 불러오는 중 {loaded} / {fileCount}</p>
      </Center>
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col select-none">
      {/* 악보 칸 */}
      <div
        ref={stageRef}
        className="relative flex-1 overflow-hidden touch-none"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { pointerStart.current = null; }}
      >
        {/* 앞뒤 장도 미리 그려 두어 넘길 때 바로 보인다 */}
        {stage.w > 0 && [current - 1, current, current + 1].map((i) =>
          sheets[i] ? (
            <SheetView key={i} sheet={sheets[i]} w={stage.w} h={stage.h} visible={i === current} />
          ) : null
        )}

        {/* 곡이 바뀔 때 제목 */}
        {songToast && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl bg-[#FFFDF9] border border-[#E0DBD0] shadow-sm text-sm font-bold text-[#121110]">
            {songToast}
          </div>
        )}

        {/* 처음 열 때 한 번 보여 주는 안내 */}
        {showHelp && (
          <div className="pointer-events-none absolute inset-0 flex">
            <HelpZone label="앞 장" className="w-[30%]" />
            <HelpZone label="메뉴" className="flex-1 border-x border-dashed border-[#E8481C]/40" />
            <HelpZone label="다음 장" className="w-[30%]" />
          </div>
        )}

        {/* 쪽 표시 (늘 작게) */}
        <div className="pointer-events-none absolute bottom-2 right-3 text-[12px] font-bold text-t-muted bg-[#F5F2EC]/90 px-2 py-0.5 rounded-md">
          {sheet.song + 1}곡{sheet.keyLabel ? ` · ${sheet.keyLabel}` : ''} · {sheet.page + 1}/{sheet.count}
        </div>
      </div>

      {/* 메뉴 (가운데를 누르면 나온다) */}
      {showMenu && (
        <div className="absolute top-0 left-0 right-0 z-10 bg-[#FFFDF9] border-b border-[#E0DBD0] px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2">
          <IconButton label="닫기" onClick={close}><X size={20} /></IconButton>
          <div className="min-w-0 flex-1 px-1">
            <p className="text-sm font-bold text-[#121110] truncate">{song?.title}</p>
            <p className="text-[12px] text-t-muted">
              {sheet.song + 1}번 곡 / {songs.length}곡 · {sheet.page + 1}/{sheet.count}쪽
            </p>
          </div>
          <IconButton label="곡 목록" onClick={() => setShowList((v) => !v)} active={showList}><ListMusic size={20} /></IconButton>
          {canFull && (
            <IconButton label={isFull ? '전체 화면 끄기' : '전체 화면'} onClick={toggleFull}>
              {isFull ? <Minimize size={20} /> : <Maximize size={20} />}
            </IconButton>
          )}
          </div>
          {/* 여러 키가 든 악보면 키 고르기 */}
          {sheet.keyLabel && songKeys.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-2 pl-1">
              <span className="text-[12px] text-t-muted shrink-0 mr-1">키</span>
              {songKeys.map((k, i) => (
                <button
                  key={k + i}
                  type="button"
                  onClick={() => chooseKey(sheet.song, i)}
                  className={`shrink-0 min-w-11 h-9 px-3 rounded-lg text-sm font-bold border ${
                    k === sheet.keyLabel
                      ? 'bg-[#B3350F] border-[#B3350F] text-white'
                      : 'bg-[#FFFDF9] border-[#E0DBD0] text-[#121110] hover:bg-[#F5F2EC]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 곡 목록 */}
      {showMenu && showList && (
        <div className="absolute top-[112px] right-3 z-10 w-[min(320px,calc(100vw-24px))] max-h-[70vh] overflow-y-auto rounded-xl bg-[#FFFDF9] border border-[#E0DBD0] shadow-lg py-1">
          {songs.map((s, i) => {
            const has = sheetSongs.has(i);
            const isNow = i === sheet.song;
            return (
              <button
                key={i}
                disabled={!has}
                onClick={() => goToSong(i)}
                className={`w-full text-left px-4 py-3 flex items-center gap-3 ${has ? 'hover:bg-[#F5F2EC]' : 'opacity-60'}`}
              >
                <span className={`w-6 text-sm font-bold ${isNow ? 'text-[#B3350F]' : 'text-t-muted'}`}>{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-bold ${isNow ? 'text-[#B3350F]' : 'text-[#121110]'}`}>{s.title}</span>
                  {!has && <span className="block text-[12px] text-t-muted">악보 없음</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// --- 한 장 그리기: 화면에 맞춰 한 장이 다 보이게 ---
function SheetView({ sheet, w, h, visible }: { sheet: Sheet; w: number; h: number; visible: boolean }) {
  const { source } = sheet;
  const style = { visibility: visible ? 'visible' : 'hidden' } as const;

  if (source.kind === 'img') {
    return (
      <div className="absolute inset-0 flex items-center justify-center p-1" style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={source.src} alt="" draggable={false} className="max-w-full max-h-full object-contain bg-white shadow-sm" />
      </div>
    );
  }
  if (source.kind === 'error') {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center" style={style}>
        <p className="text-base font-bold text-[#121110]">이 곡 악보를 열지 못했습니다</p>
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          onPointerUp={(e) => e.stopPropagation()}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFFDF9] border border-[#E0DBD0] text-sm font-bold text-[#B3350F]"
        >
          새 창에서 열기 <ExternalLink size={14} />
        </a>
      </div>
    );
  }
  return <PdfPage doc={source.doc} pageNo={sheet.pdfPage} w={w} h={h} style={style} />;
}

function PdfPage({ doc, pageNo, w, h, style }: { doc: PDFDocumentProxy; pageNo: number; w: number; h: number; style: React.CSSProperties }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let cancelRender: (() => void) | undefined;
    (async () => {
      const page = await doc.getPage(pageNo);
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      const base = page.getViewport({ scale: 1 });
      const fit = Math.min((w - 8) / base.width, (h - 8) / base.height);
      // 레티나 화면에서도 음표가 또렷하게, 다만 너무 크게는 그리지 않는다
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const scale = Math.min(fit * dpr, 4096 / base.width);
      const viewport = page.getViewport({ scale });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const task = page.render({ canvas, viewport });
      cancelRender = () => task.cancel();
      await task.promise;
      if (!cancelled) setSize({ w: Math.floor(base.width * fit), h: Math.floor(base.height * fit) });
    })().catch((e) => {
      if (!cancelled && (e as { name?: string })?.name !== 'RenderingCancelledException') console.error('악보 쪽 그리기 실패:', e);
    });
    return () => {
      cancelled = true;
      cancelRender?.();
    };
  }, [doc, pageNo, w, h]);

  return (
    <div className="absolute inset-0 flex items-center justify-center" style={style}>
      <canvas
        ref={canvasRef}
        className="bg-white shadow-sm"
        style={size ? { width: size.w, height: size.h } : { width: 0, height: 0 }}
      />
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="fixed inset-0 flex flex-col items-center justify-center text-center px-6">{children}</div>;
}

function HelpZone({ label, className }: { label: string; className: string }) {
  return (
    <div className={`flex items-center justify-center bg-[#E8481C]/[0.06] ${className}`}>
      <span className="px-3 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E0DBD0] text-sm font-bold text-[#121110]">{label}</span>
    </div>
  );
}

function IconButton({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-[#121110] ${active ? 'bg-[#E8481C]/15 text-[#B3350F]' : 'hover:bg-[#F5F2EC]'}`}
    >
      {children}
    </button>
  );
}
