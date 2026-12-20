'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { pagesForKey } from '@/lib/sheets/keys';

interface SheetPagesProps {
  sheetId: string;
  title: string;
  keyCount: number;
  keyIndex: number;
  /** 프리미엄 악보를 열 때 쓰는 로그인 토큰 */
  getToken: () => Promise<string | null>;
}

/** 고른 키의 악보 쪽만 화면 너비에 맞춰 그린다. 파일은 한 번만 받아서 키를 바꿔도 바로 보인다. */
export default function SheetPages({ sheetId, title, keyCount, keyIndex, getToken }: SheetPagesProps) {
  const t = useTranslations('sheets');
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [failed, setFailed] = useState(false);
  const tokenRef = useRef(getToken);

  useEffect(() => {
    tokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    let cancelled = false;
    let destroy: (() => void) | undefined;

    (async () => {
      try {
        // 오래된 휴대폰에서도 보이도록 pdf.js 의 legacy 판을 쓴다
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString();

        const token = await tokenRef.current();
        const res = await fetch(`/api/sheets/${sheetId}/file`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) throw new Error(`악보 파일 응답 ${res.status}`);
        const data = await res.arrayBuffer();
        if (cancelled) return;

        const task = pdfjs.getDocument({ data });
        destroy = () => void task.destroy();
        const doc = await task.promise;
        if (!cancelled) setPdf(doc);
      } catch (e) {
        if (cancelled) return;
        console.error('악보 표시 실패:', e);
        setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [sheetId]);

  if (failed) {
    return <p className="py-20 px-6 text-center text-sm text-t-soft">{t('sheetLoadFailed')}</p>;
  }
  if (!pdf) {
    return (
      <div role="status" className="aspect-[612/792] w-full rounded-lg border border-[#E0DBD0] bg-white flex flex-col items-center justify-center gap-3">
        <span className="w-7 h-7 rounded-full border-2 border-[#E8481C] border-t-transparent animate-spin" />
        <span className="text-sm text-t-soft">{t('sheetLoading')}</span>
      </div>
    );
  }

  const pages = pagesForKey(pdf.numPages, keyCount, keyIndex)
    ?? Array.from({ length: pdf.numPages }, (_, i) => i);

  return (
    <div className="space-y-3">
      {pages.map((page, i) => (
        <PageCanvas key={page} pdf={pdf} page={page + 1} label={t('sheetPageAlt', { title, page: i + 1 })} />
      ))}
    </div>
  );
}

function PageCanvas({ pdf, page, label }: { pdf: PDFDocumentProxy; page: number; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let cancelRender: (() => void) | undefined;

    (async () => {
      const pdfPage = await pdf.getPage(page);
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      // 화면 너비의 두 배로 그려 손가락으로 확대해도 음표가 또렷하다
      const width = Math.min(2000, Math.max(1200, canvas.clientWidth * 2));
      const viewport = pdfPage.getViewport({ scale: width / pdfPage.getViewport({ scale: 1 }).width });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const task = pdfPage.render({ canvas, viewport });
      cancelRender = () => task.cancel();
      await task.promise;
    })().catch((e) => {
      if (!cancelled) console.error('악보 쪽 그리기 실패:', e);
    });

    return () => {
      cancelled = true;
      cancelRender?.();
    };
  }, [pdf, page]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      width={612}
      height={792}
      className="block w-full h-auto rounded-lg border border-[#E0DBD0] bg-white"
    />
  );
}
