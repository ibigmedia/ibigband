/**
 * 한 PDF 안에 여러 키 악보가 이어져 있는 묶음을 키별로 나누는 도우미.
 *
 * 규칙: 악보의 key 칸에 쉼표로 적은 순서("E♭, E, C")와 PDF 안의 순서가 같고,
 * 키마다 쪽수가 같다. "E-F" 처럼 줄표로 이은 것은 곡 중간에 조가 바뀌는 한 악보다.
 * "밴드용"은 보기 전용이라는 표시다. 썸네일 그림만 보여 주며 PDF 에는 넣지 않는다.
 */
const BAND_PREVIEW = '밴드용';

const splitLabels = (key?: string) => (key || '').split(',').map((k) => k.trim()).filter(Boolean);

export function splitSheetKeys(key?: string): string[] {
  return splitLabels(key).filter((k) => k !== BAND_PREVIEW);
}

/** 녹음 전이라 보여 주기만 하는 밴드용 악보가 있는지 */
export function hasBandPreview(key?: string): boolean {
  return splitLabels(key).includes(BAND_PREVIEW);
}

/** 키 하나가 차지하는 쪽 번호(0부터). 고르게 나뉘지 않으면 null — 잘못 자르느니 전체를 보여 준다. */
export function pagesForKey(totalPages: number, keyCount: number, keyIndex: number): number[] | null {
  if (keyCount < 2 || keyIndex < 0 || keyIndex >= keyCount) return null;
  if (totalPages < keyCount || totalPages % keyCount !== 0) return null;
  const size = totalPages / keyCount;
  return Array.from({ length: size }, (_, i) => keyIndex * size + i);
}
