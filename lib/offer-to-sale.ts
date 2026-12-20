import type { Offer, PaymentMethod, SaleItem } from "@/lib/db/schema";
import { cardUnitPrice, computeOffer, DEFAULT_OFFER_SETTINGS, formatMoney, formatOfferNo, round2 } from "@/lib/offer-calc";
import { computeSale, installmentLabel } from "@/lib/customer-calc";
import type { SaleDraft } from "@/components/panel/sale-form";

export type OfferSaleOption = { key: string; label: string; total: number; inOffer: boolean };

type Terms = {
  paymentMethod: PaymentMethod | null;
  installments: number | null;
  termDays: number | null;
};

type Variant = Terms & {
  key: string;
  label: string;
  prices: number[];
  financingFee: number;
  /** Teklifte müşteriye gösterildi mi */
  inOffer: boolean;
  note?: string;
};

const settingsOf = (offer: Offer) => ({ ...DEFAULT_OFFER_SETTINGS, ...offer.settings });

/** Satışa aktarılabilecek ödeme seçenekleri. Çek / senet, teklifte kapalı olsa da teklifin oranlarıyla sunulur. */
function variants(offer: Offer): Variant[] {
  const s = settingsOf(offer);
  const items = offer.items ?? [];
  const cash = items.map((it) => it.unitPrice);
  const calc = computeOffer(items, s);
  const out: Variant[] = [
    {
      key: "cash",
      label: "Peşin",
      paymentMethod: null,
      installments: null,
      termDays: null,
      prices: cash,
      financingFee: 0,
      inOffer: true,
    },
  ];

  if (s.showCard) {
    for (const inst of s.installments) {
      const subtotal = calc.card.find((c) => c.count === inst.count)?.subtotal ?? calc.cash.subtotal;
      const fee = round2(subtotal - calc.cash.subtotal);
      out.push({
        key: `card-${inst.count}`,
        label: `Kredi Kartı · ${installmentLabel(inst.count)}`,
        paymentMethod: "card",
        installments: inst.count,
        termDays: null,
        // Elle girilen kart fiyatı peşinin altındaysa fark eksiye düşer; o durumda kart fiyatları yazılır
        prices: fee >= 0 ? cash : items.map((it) => cardUnitPrice(it, inst)),
        financingFee: Math.max(0, fee),
        inOffer: true,
      });
    }
  }

  const instruments = [
    { method: "check", label: "Çek" },
    { method: "note", label: "Senet" },
  ] as const;
  for (const ins of instruments) {
    const inOffer = s.showDeferred && s.deferredLabel === ins.label;
    for (const d of calc.deferred) {
      out.push({
        key: `${ins.method}-${d.days}`,
        label: `${ins.label} · ${d.days} gün vade`,
        paymentMethod: ins.method,
        installments: null,
        termDays: d.days,
        prices: cash,
        financingFee: round2(calc.cash.subtotal * (d.rate / 100)),
        inOffer,
        note:
          inOffer && s.downPaymentRate > 0
            ? `Teklifteki peşinat (%${s.downPaymentRate}): ${formatMoney(d.downPayment, s.currency)} — alındığında tahsilat olarak girin.`
            : undefined,
      });
    }
  }
  return out;
}

function saleItems(offer: Offer, prices: number[]): SaleItem[] {
  return (offer.items ?? []).map((it, i) => ({
    productId: it.productId ?? null,
    code: it.code,
    name: it.name,
    unit: it.unit ?? "MT",
    quantity: it.quantity,
    unitPrice: prices[i],
  }));
}

export const offerCurrency = (offer: Offer) => settingsOf(offer).currency ?? "TRY";

export function offerSaleOptions(offer: Offer): OfferSaleOption[] {
  const vatRate = settingsOf(offer).vatRate;
  return variants(offer).map((v) => ({
    key: v.key,
    label: v.label,
    inOffer: v.inOffer,
    total: computeSale(saleItems(offer, v.prices), vatRate, v.financingFee).total,
  }));
}

/** Tekliften, kaydedilmeden önce kontrol edilecek satış taslağı. */
/** rate: 1 birim teklif para biriminin TL karşılığı (TL teklifte 1). Cari hesaplar TL tutulur. */
export function offerToSaleDraft(offer: Offer, optionKey: string, saleDate: string, rate = 1): SaleDraft {
  const currency = offerCurrency(offer);
  const toTry = (n: number) => round2(n * rate);
  const all = variants(offer);
  const v = all.find((x) => x.key === optionKey) ?? all[0];
  return {
    saleDate,
    kind: "sale",
    // Henüz teslim edilmedi: bakiyeye yansımaz
    status: "order",
    items: saleItems(offer, v.prices.map(toTry)),
    vatRate: settingsOf(offer).vatRate,
    notes: [
      `${formatOfferNo(offer.id, offer.offerDate)} numaralı tekliften oluşturuldu.`,
      currency === "TRY" ? null : `Teklif ${currency} cinsindendi; kur: 1 ${currency} = ${formatMoney(rate)}.`,
      v.note,
    ]
      .filter(Boolean)
      .join("\n"),
    paymentMethod: v.paymentMethod,
    installments: v.installments,
    termDays: v.termDays,
    financingFee: toTry(v.financingFee),
    sourceOfferId: offer.id,
  };
}
