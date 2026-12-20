import type { OfferDraft } from "@/lib/offers";

/**
 * Kaydedilmemiş teklifin tarayıcıdaki yedeği (yalnızca bu cihaz).
 * base: kayıtlı teklifte yedeğin alındığı sürüm; teklif sonradan değiştiyse eski yedek kullanılmaz.
 */
type Stored = { base: string | null; draft: OfferDraft };

export function offerDraftKey(offerId: number | undefined, sourceQuoteId: number | null): string {
  if (offerId) return `offer-draft:${offerId}`;
  return sourceQuoteId ? `offer-draft:new:quote-${sourceQuoteId}` : "offer-draft:new";
}

export function readOfferDraft(key: string, base: string | null): OfferDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Stored;
    if (stored.base !== base || !Array.isArray(stored.draft?.items) || !stored.draft.settings) return null;
    return stored.draft;
  } catch {
    return null;
  }
}

export function writeOfferDraft(key: string, base: string | null, draft: OfferDraft): void {
  try {
    window.localStorage.setItem(key, JSON.stringify({ base, draft } satisfies Stored));
  } catch {
    // depolama kapalı veya dolu: yedeksiz devam
  }
}

export function clearOfferDraft(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // depolama kapalı
  }
}
