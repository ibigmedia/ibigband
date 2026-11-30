// 로고 글자 (A안): 굵은 IBIG + 가벼운 band. 색은 바탕을 따라감(밝은 바탕 먹색 / 어두운 바탕 흰색).
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`leading-none whitespace-nowrap ${className}`}>
      <span className="font-extrabold tracking-[-0.04em]">IBIG</span>{" "}
      <span className="font-medium tracking-[-0.02em] text-t-soft">band</span>
    </span>
  );
}
