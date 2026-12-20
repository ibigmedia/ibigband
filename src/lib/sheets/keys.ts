/**
 * 한 PDF 안에 여러 키 악보가 이어져 있는 묶음을 키별로 나누는 도우미.
 *
 * 규칙: 악보의 key 칸에 쉼표로 적은 순서("E♭, E, C")와 PDF 안의 순서가 같고,
 * 키마다 쪽수가 같다. 맨 앞 이름이 "밴드용"이면 뒤의 키는 한 쪽씩이고 나머지 앞쪽이 모두 밴드용이다. "E-F" 처럼 줄표로 이은 것은 곡 중간에 조가 바뀌는 한 악보다.
 */
export function splitSheetKeys(key?: string): string[] {
  return (key || '').split(',').map((k) => k.trim()).filter(Boolean);
}

/** 여러 키 악보 앞에 함께 묶은 밴드용(전주·간주·엔딩까지 적은) 악보의 이름 */
export const BAND_SCORE = '밴드용';

/** 키 하나가 차지하는 쪽 번호(0부터). 고르게 나뉘지 않으면 null — 잘못 자르느니 전체를 보여 준다. */
export function pagesForKey(totalPages: number, keys: string[], keyIndex: number): number[] | null {
  const keyCount = keys.length;
  if (keyCount < 2 || keyIndex < 0 || keyIndex >= keyCount) return null;
  if (totalPages < keyCount) return null;
  if (keys[0] === BAND_SCORE) {
    const bandPages = totalPages - (keyCount - 1);
    return keyIndex === 0 ? Array.from({ length: bandPages }, (_, i) => i) : [bandPages + keyIndex - 1];
  }
  if (totalPages % keyCount !== 0) return null;
  const size = totalPages / keyCount;
  return Array.from({ length: size }, (_, i) => keyIndex * size + i);
}
