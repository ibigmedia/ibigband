import { adminDb } from '@/lib/firebase/admin';
import { canAccessPremium, type VerifiedUser } from '@/lib/api-auth';
import type { SheetPurchase } from '@/types/purchase';

/** 프리미엄 악보 PDF를 받을 수 있는지: 멤버십이 있거나, 이 악보를 사서 기한이 남아 있을 때 */
export async function canDownloadPremiumSheet(user: VerifiedUser | null, sheetId: string): Promise<boolean> {
  if (canAccessPremium(user)) return true;
  if (!user || !adminDb) return false;

  const snap = await adminDb
    .collection('users').doc(user.uid)
    .collection('purchasedSheets').doc(sheetId)
    .get();
  if (!snap.exists) return false;
  const purchase = snap.data() as SheetPurchase | undefined;
  const exp = purchase?.expiresAt ? Date.parse(purchase.expiresAt) : 0;
  return Number.isFinite(exp) && exp > Date.now();
}
