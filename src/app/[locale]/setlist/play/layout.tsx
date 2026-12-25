// 연주 모드는 사이트 메뉴 없이 화면 전체를 악보로 쓴다
export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return <div className="fixed inset-0 z-[9999] bg-[#F5F2EC]">{children}</div>;
}
