// 로고 마크 (A안 '노래하는 I', 2026-11-30): 대문자 I가 음표 기둥, 위의 주황 점은 말씀의 빛.
// 어두운 타일 위에 흰색으로 쓴다. 탭·앱 아이콘(src/app/icon.svg 등)도 같은 모양.
export default function BandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <circle cx="57" cy="20" r="9" fill="#E8481C" />
      <rect x="52" y="36" width="10" height="40" rx="5" fill="#fff" />
      <ellipse cx="44" cy="76" rx="15.5" ry="11.5" transform="rotate(-22 44 76)" fill="#fff" />
    </svg>
  );
}
