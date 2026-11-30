// 찬양 공개일 표기. 서버와 브라우저 표기가 달라 화면이 어긋나지 않도록 직접 만듭니다(서울 시각 기준).
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatPraiseDate(iso: string, locale: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const d = new Date(t + 9 * 60 * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const day = d.getUTCDate();
  return locale === 'ko' ? `${y}.${m + 1}.${day}` : `${MONTHS_EN[m]} ${day}, ${y}`;
}
