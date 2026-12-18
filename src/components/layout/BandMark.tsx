// 로고 마크 (IB 심볼, 2026-12-18): IBIG 로고의 앞 세 기둥(IB)에 모서리만 살짝 둥글게, 오렌지 그러데이션.
// 어두운 타일 위에 쓴다. 탭·앱 아이콘(src/app/icon.svg 등)도 같은 모양. 글자 모양은 바꾸지 않는다.
export default function BandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ib-mark" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="334" y2="466">
          <stop offset="0" stopColor="#FF6B6B" />
          <stop offset="0.5" stopColor="#FF9F45" />
          <stop offset="1" stopColor="#FFD03E" />
        </linearGradient>
      </defs>
      <path
        transform="translate(20.97 10) scale(0.1741)"
        fill="url(#ib-mark)"
        d="M0.0 5.0A5.0 5.0 0 0 1 5.0 0.0L83.5 0.0A5.0 5.0 0 0 1 88.5 5.0L88.5 114.8A5.0 5.0 0 0 1 85.6 119.4L7.1 156.6A5.0 5.0 0 0 1 0.0 152.1ZM0.0 198.7A5.0 5.0 0 0 1 1.7 195.0L80.2 125.4A5.0 5.0 0 0 1 88.5 129.1L88.5 265.8A5.0 5.0 0 0 1 86.9 269.5L8.4 341.3A5.0 5.0 0 0 1 0.0 337.6ZM122.0 85.2A5.0 5.0 0 0 1 123.6 81.5L202.1 7.9A5.0 5.0 0 0 1 210.5 11.5L210.5 381.8A5.0 5.0 0 0 1 208.9 385.5L130.4 458.2A5.0 5.0 0 0 1 122.0 454.6ZM245.0 5.0A5.0 5.0 0 0 1 250.0 0.0L328.5 0.0A5.0 5.0 0 0 1 333.5 5.0L333.5 36.8A5.0 5.0 0 0 1 331.8 40.5L253.3 110.1A5.0 5.0 0 0 1 245.0 106.4ZM245.0 129.1A5.0 5.0 0 0 1 253.3 125.4L331.8 195.0A5.0 5.0 0 0 1 333.5 198.7L333.5 265.8A5.0 5.0 0 0 1 331.9 269.5L253.4 341.3A5.0 5.0 0 0 1 245.0 337.6Z"
      />
    </svg>
  );
}
