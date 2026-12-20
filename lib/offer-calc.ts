import { ROLL_UNIT_LABELS } from "@/lib/units";
import type { OfferCurrency, OfferInstallment, OfferItem, OfferSettings } from "@/lib/db/schema";

export const DEFAULT_OFFER_NOTES = [
  "Fiyatlarımıza KDV dahil değildir.",
  "Nakliye alıcıya aittir.",
  "Termin süresi sipariş miktarına göre belirlenmektedir.",
  "Fiyatlarımızda ani hammadde ve döviz kuru değişiklikleri durumunda revizyon yapma hakkımız saklıdır.",
  "Olası fiyat değişikliği durumunda sipariş öncesi müşteriye bilgilendirme yapılacaktır.",
].join("\n");

export const CURRENCY_SYMBOLS: Record<OfferCurrency, string> = { TRY: "₺", USD: "$" };

export const DEFAULT_OFFER_SETTINGS: OfferSettings = {
  currency: "TRY",
  vatRate: 20,
  showCard: true,
  installments: [
    { count: 2, rate: 6 },
    { count: 3, rate: 7.8 },
    { count: 4, rate: 10 },
  ],
  showDeferred: true,
  deferredLabel: "Senet",
  monthlyRate: 4,
  downPaymentRate: 20,
  termDays: [30, 60, 90, 120],
  transferDiscount: 3,
};

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function cardUnitPrice(item: OfferItem, inst: OfferInstallment): number {
  const manual = item.cardPrices?.[String(inst.count)];
  if (typeof manual === "number" && Number.isFinite(manual) && manual > 0) return manual;
  return round2(item.unitPrice * (1 + inst.rate / 100));
}

export type Totals = { subtotal: number; vat: number; total: number };

export type DeferredTerm = Totals & {
  days: number;
  /** Vade farkı yüzdesi */
  rate: number;
  downPayment: number;
  remaining: number;
};

export type OfferComputation = {
  cash: Totals;
  card: (Totals & { count: number })[];
  deferred: DeferredTerm[];
};

function withVat(subtotal: number, vatRate: number): Totals {
  const vat = subtotal * (vatRate / 100);
  return { subtotal, vat, total: subtotal + vat };
}

export function lineTotal(item: OfferItem, price = item.unitPrice): number {
  return (item.quantity || 0) * (price || 0);
}

export function computeOffer(items: OfferItem[], s: OfferSettings): OfferComputation {
  const base = items.reduce((sum, it) => sum + lineTotal(it), 0);

  const card = s.installments.map((inst) => {
    const subtotal = items.reduce((sum, it) => sum + lineTotal(it, cardUnitPrice(it, inst)), 0);
    return { count: inst.count, ...withVat(subtotal, s.vatRate) };
  });

  const deferred = s.termDays.map((days) => {
    const rate = s.monthlyRate * (days / 30);
    const t = withVat(base * (1 + rate / 100), s.vatRate);
    const downPayment = t.total * (s.downPaymentRate / 100);
    return { days, rate, ...t, downPayment, remaining: t.total - downPayment };
  });

  return { cash: withVat(base, s.vatRate), card, deferred };
}

const moneyFormat = (currency: OfferCurrency) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moneyFmts: Record<OfferCurrency, Intl.NumberFormat> = { TRY: moneyFormat("TRY"), USD: moneyFormat("USD") };

const numFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
const pctFmt = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

export const formatMoney = (n: number, currency: OfferCurrency = "TRY") => moneyFmts[currency].format(round2(n));
export const formatNumber = (n: number) => numFmt.format(n);
export const formatPercent = (n: number) => `${pctFmt.format(n)}%`;
export const formatRate = (n: number) => `${numFmt.format(n)}%`;

export function unitLabel(item: OfferItem): string {
  return ROLL_UNIT_LABELS.tr[item.unit ?? "MT"];
}

export function formatQuantity(item: OfferItem): string {
  return `${formatNumber(item.quantity)} ${unitLabel(item)}`;
}

export function formatPackage(item: OfferItem): string {
  if (!item.packageSize) return "";
  return `${formatNumber(item.packageSize)} ${ROLL_UNIT_LABELS.tr[item.packageUnit ?? "MT"]}`;
}

export function formatOfferNo(id: number, offerDate: string): string {
  return `TKF-${offerDate.slice(0, 4)}-${String(id).padStart(4, "0")}`;
}

export function formatOfferDate(offerDate: string): string {
  const [y, m, d] = offerDate.split("-");
  return `${d}.${m}.${y}`;
}

export function todayIso(): string {
  const now = new Date();
  const tz = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Istanbul" }));
  const mm = String(tz.getMonth() + 1).padStart(2, "0");
  const dd = String(tz.getDate()).padStart(2, "0");
  return `${tz.getFullYear()}-${mm}-${dd}`;
}
