"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { X, ListMusic, Maximize, Minimize, ExternalLink, Check, Loader2 } from 'lucide-react';
import { PLAY_STORAGE_KEY, type PlaySong } from '@/lib/setlist/play';
import { splitSheetKeys, pagesForKey } from '@/lib/sheets/keys';

const KEY_PICK_STORAGE = 'ibigband_play_keys';
const VIEW_STORAGE = 'ibigband_play_view';
const SW_URL = '/setlist/play-sw.js';
const SW_SCOPE = '/setlist/play';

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

// --- 화면 한 번에 보이는 것 ---
// 한 장: [i] / 두 장(가로): 같은 곡의 [i, i+1] / 반 장 넘기기: 위쪽 절반만 다음 장인 [i, i+1]
type ViewMode = 'single' | 'two' | 'half';
interface View {
  key: string;
  sheets: number[];
  half?: boolean;
}

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: 'single', label: '한 장' },
  { id: 'two', label: '두 장' },
  { id: 'half', label: '반 장씩' },
];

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

/** 넘기는 순서를 만든다. 두 장 보기에서 곡이 바뀌면 새 곡은 왼쪽부터 시작한다 */
function buildViews(sheets: Sheet[], mode: 'single' | 'two' | 'half'): View[] {
  const views: View[] = [];
  if (mode === 'two') {
    for (let i = 0; i < sheets.length; i++) {
      const pair = sheets[i + 1] && sheets[i + 1].song === sheets[i].song;
      views.push({ key: `t${i}`, sheets: pair ? [i, i + 1] : [i] });
      if (pair) i++;
    }
    return views;
  }
  sheets.forEach((_, i) => {
    views.push({ key: `s${i}`, sheets: [i] });
    if (mode === 'half' && i + 1 < sheets.length) views.push({ key: `h${i}`, sheets: [i, i + 1], half: true });
  });
  return views;
}

function findView(views: View[], anchor: number, inHalf: boolean): number {
  const i = views.findIndex((v) => (inHalf ? v.half && v.sheets[0] === anchor : !v.half && v.sheets.includes(anchor)));
  if (i >= 0) return i;
  return Math.max(0, views.findIndex((v) => v.sheets.includes(anchor)));
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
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
      if (blob.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|bmp)$/i.test(decodeURIComponent(new URL(url, location.href).pathname))) {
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

/** 인터넷 없이도 다시 열 수 있게 이 화면과 악보 파일을 기기에 저장한다 */
async function saveForOffline(fileUrls: string[]): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;
  await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
  const reg = await navigator.serviceWorker.ready;
  const worker = reg.active;
  if (!worker) return false;
  // 이 화면이 실제로 받아 쓴 파일(글꼴·스크립트·pdf.js)과 악보 파일
  const assets = performance
    .getEntriesByType('resource')
    .map((e) => e.name)
    .filter((u) => u.startsWith(`${location.origin}/_next/`));
  const urls = [location.origin + location.pathname, ...assets, ...fileUrls.map((u) => new URL(u, location.href).href)];
  return new Promise<boolean>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => resolve(Boolean((e.data as { ok?: boolean })?.ok));
    worker.postMessage({ type: 'save', urls }, [channel.port2]);
    setTimeout(() => resolve(false), 60000);
  });
}

function readSongs(): PlaySong[] {
  return readJson<PlaySong[]>(PLAY_STORAGE_KEY, []);
}

export default function PlayMode() {
  const [songs] = useState<PlaySong[]>(readSongs);
  const [sources, setSources] = useState<(Source | null)[] | null>(null);
  const [keyPick, setKeyPick] = useState<Record<string, number>>(() => readJson(KEY_PICK_STORAGE, {}));
  const [viewMode, setViewMode] = useState<ViewMode>(() => readJson<ViewMode>(VIEW_STORAGE, 'two'));
  const [loaded, setLoaded] = useState(0);
  // 지금 보는 첫 장(sheets 번호)과, 반 장만 넘긴 상태인지
  const [anchor, setAnchor] = useState(0);
  const [inHalf, setInHalf] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showList, setShowList] = useState(false);
  const [showHelp, setShowHelp] = useState(true);
  const [songToast, setSongToast] = useState<string | null>(null);
  const [isFull, setIsFull] = useState(false);
  const [canFull] = useState(() => !!document.fullscreenEnabled);
  const [offline, setOffline] = useState<'saving' | 'ready' | 'none'>('saving');
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  const sheets = useMemo(() => (sources ? buildSheets(sources, songs, keyPick) : []), [sources, songs, keyPick]);
  const landscape = stage.w > stage.h * 1.1;
  // 두 장 보기는 가로 화면에서만, 세로로 세우면 한 장씩
  const layout = viewMode === 'two' && !landscape ? 'single' : viewMode;
  const views = useMemo(() => buildViews(sheets, layout), [sheets, layout]);
  const current = findView(views, anchor, inHalf);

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
      const list = await Promise.all(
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
      setSources(list);
      // 3) 다 받았으면 인터넷 없이 볼 수 있게 저장
      const ok = await saveForOffline(songs.flatMap((s) => (s.fileUrl ? [s.fileUrl] : []))).catch((e) => {
        console.error('오프라인 저장 실패:', e);
        return false;
      });
      if (!cancelled) setOffline(ok ? 'ready' : 'none');
    })();
    return () => {
      cancelled = true;
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
      docs.forEach((d) => void d.destroy());
    };
  }, [songs]);

  // 4) 악보 칸 크기 재기 (돌리거나 창 크기를 바꾸면 다시 맞춘다)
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

  // 5) 연주하는 동안 화면이 꺼지지 않게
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

  // 화면에서 '지금 읽는 장': 반 장 넘긴 상태면 위쪽에 보이는 다음 장
  const mainSheet = (v: View | undefined) => (v ? sheets[v.half ? v.sheets[1] : v.sheets[0]] : undefined);

  // --- 넘기기 ---
  const goView = useCallback(
    (index: number) => {
      const v = views[index];
      if (!v) return;
      const now = mainSheet(views[current]);
      const next = mainSheet(v);
      if (next && next.song !== now?.song) {
        setSongToast(`${songs[next.song]?.title ?? ''}${next.keyLabel ? ` · ${next.keyLabel}` : ''}`);
      }
      setAnchor(v.sheets[0]);
      setInHalf(!!v.half);
      setShowHelp(false);
    },
    // mainSheet는 sheets만 쓴다
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [views, current, sheets, songs]
  );
  const next = useCallback(() => goView(current + 1), [current, goView]);
  const prev = useCallback(() => goView(current - 1), [current, goView]);

  const goToSheet = (sheetIndex: number) => {
    setAnchor(Math.max(0, sheetIndex));
    setInHalf(false);
  };

  // 키를 바꾸면 그 곡 첫 장으로 간다
  const chooseKey = (song: number, keyIndex: number) => {
    if (!sources) return;
    const pick = { ...keyPick, [songs[song].title]: keyIndex };
    localStorage.setItem(KEY_PICK_STORAGE, JSON.stringify(pick));
    setKeyPick(pick);
    goToSheet(buildSheets(sources, songs, pick).findIndex((s) => s.song === song));
  };

  const chooseView = (mode: ViewMode) => {
    localStorage.setItem(VIEW_STORAGE, JSON.stringify(mode));
    setViewMode(mode);
    setInHalf(false);
  };

  const goToSong = (song: number) => {
    const idx = sheets.findIndex((s) => s.song === song);
    if (idx >= 0) goToSheet(idx);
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
          e.preventDefault(); goView(0); break;
        case 'End':
          e.preventDefault(); goView(views.length - 1); break;
        case 'Escape':
          setShowList(false); setShowMenu(false); break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, goView, views.length]);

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
  const view = views[current];
  const sheet = mainSheet(view);
  const song = sheet ? songs[sheet.song] : undefined;
  const songKeys = song ? splitSheetKeys(song.keys) : [];
  // 쪽 표시: 두 장이면 "1-2/4"
  // 반 장만 넘긴 상태면 "2/3 위쪽"
  const pageLabel = sheet
    ? view && view.sheets.length === 2 && !view.half
      ? `${sheet.page + 1}-${sheets[view.sheets[1]].page + 1}/${sheet.count}`
      : `${sheet.page + 1}/${sheet.count}${view?.half ? ' 위쪽' : ''}`
    : '';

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
  if (!sources || !sheet || !view) {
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
        {/* 앞뒤 화면도 미리 그려 두어 넘길 때 바로 보인다 */}
        {stage.w > 0 && [current - 1, current, current + 1].map((i) =>
          views[i] ? (
            <ViewLayer key={views[i].key} view={views[i]} sheets={sheets} w={stage.w} h={stage.h} visible={i === current} />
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
          {sheet.song + 1}곡{sheet.keyLabel ? ` · ${sheet.keyLabel}` : ''} · {pageLabel}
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
                {sheet.song + 1}번 곡 / {songs.length}곡 · {pageLabel}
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
            <ChipRow label="키">
              {songKeys.map((k, i) => (
                <Chip key={k + i} active={k === sheet.keyLabel} onClick={() => chooseKey(sheet.song, i)}>{k}</Chip>
              ))}
            </ChipRow>
          )}

          {/* 보기 방식 */}
          <ChipRow label="보기">
            {VIEW_MODES.map((m) => (
              <Chip key={m.id} active={viewMode === m.id} onClick={() => chooseView(m.id)}>{m.label}</Chip>
            ))}
            {viewMode === 'two' && !landscape && (
              <span className="text-[12px] text-t-muted shrink-0 ml-1">가로로 돌리면 두 장</span>
            )}
          </ChipRow>

          {/* 인터넷 없이 보기 */}
          <p className="flex items-center gap-1.5 pt-2 pl-1 text-[12px] text-t-muted">
            {offline === 'saving' && (<><Loader2 size={13} className="animate-spin" /> 인터넷 없이 볼 수 있게 저장하는 중</>)}
            {offline === 'ready' && (<><Check size={13} className="text-[#B3350F]" /> 인터넷이 끊겨도 이 셋리스트를 열 수 있습니다</>)}
            {offline === 'none' && '이 기기에서는 인터넷 없이 보기를 쓸 수 없습니다'}
          </p>

          {/* 곡 목록 */}
          {showList && (
            <div className="absolute top-full right-3 mt-2 w-[min(320px,calc(100vw-24px))] max-h-[60vh] overflow-y-auto rounded-xl bg-[#FFFDF9] border border-[#E0DBD0] shadow-lg py-1">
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
      )}
    </div>
  );
}

// --- 화면 한 번 (한 장 / 두 장 / 반 장) ---
function ViewLayer({ view, sheets, w, h, visible }: { view: View; sheets: Sheet[]; w: number; h: number; visible: boolean }) {
  const style = { visibility: visible ? 'visible' : 'hidden' } as const;
  const [a, b] = view.sheets.map((i) => sheets[i]);

  if (view.half && b) {
    // 아래쪽은 지금 장의 끝부분, 위쪽은 다음 장의 첫부분
    return (
      <div className="absolute inset-0" style={style}>
        <SheetBox sheet={a} w={w} h={h} align="center" />
        <div className="absolute inset-0 bg-[#F5F2EC]" style={{ clipPath: 'inset(0 0 50% 0)' }}>
          <SheetBox sheet={b} w={w} h={h} align="center" />
        </div>
        <div className="absolute left-0 right-0 top-1/2 h-[3px] -mt-[1.5px] bg-[#E8481C]/70" />
      </div>
    );
  }
  if (b) {
    const half = Math.floor(w / 2);
    return (
      <div className="absolute inset-0 flex" style={style}>
        <SheetBox sheet={a} w={half} h={h} align="end" />
        <SheetBox sheet={b} w={w - half} h={h} align="start" />
      </div>
    );
  }
  return (
    <div className="absolute inset-0" style={style}>
      <SheetBox sheet={a} w={w} h={h} align="center" />
    </div>
  );
}

// --- 한 장 그리기: 주어진 칸에 한 장이 다 보이게 ---
type Align = 'start' | 'center' | 'end';
const JUSTIFY: Record<Align, string> = { start: 'justify-start', center: 'justify-center', end: 'justify-end' };

function SheetBox({ sheet, w, h, align }: { sheet: Sheet; w: number; h: number; align: Align }) {
  const { source } = sheet;
  const box = `relative h-full flex items-center ${JUSTIFY[align]} p-1`;
  const boxStyle = { width: w, height: h, ...(align === 'center' ? { position: 'absolute' as const, inset: 0, width: '100%' } : {}) };

  if (source.kind === 'img') {
    return (
      <div className={box} style={boxStyle}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={source.src} alt="" draggable={false} className="max-w-full max-h-full object-contain bg-white shadow-sm" />
      </div>
    );
  }
  if (source.kind === 'error') {
    return (
      <div className={`${box} flex-col justify-center text-center p-6`} style={boxStyle}>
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
  return (
    <div className={box} style={boxStyle}>
      <PdfCanvas doc={source.doc} pageNo={sheet.pdfPage} w={w} h={h} />
    </div>
  );
}

function PdfCanvas({ doc, pageNo, w, h }: { doc: PDFDocumentProxy; pageNo: number; w: number; h: number }) {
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
    <canvas
      ref={canvasRef}
      className="bg-white shadow-sm"
      style={size ? { width: size.w, height: size.h } : { width: 0, height: 0 }}
    />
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

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pt-2 pl-1">
      <span className="text-[12px] text-t-muted shrink-0 w-7">{label}</span>
      {children}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 min-w-11 h-9 px-3 rounded-lg text-sm font-bold border ${
        active ? 'bg-[#B3350F] border-[#B3350F] text-white' : 'bg-[#FFFDF9] border-[#E0DBD0] text-[#121110] hover:bg-[#F5F2EC]'
      }`}
    >
      {children}
    </button>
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
