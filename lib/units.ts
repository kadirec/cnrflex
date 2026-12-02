import type { Locale } from "@/lib/site";

/** Ürün sarımı / paket bilgisinin birimi */
export const ROLL_UNITS = ["MT", "ADET", "PAKET"] as const;
export type RollUnit = (typeof ROLL_UNITS)[number];

export const ROLL_UNIT_LABELS: Record<Locale, Record<RollUnit, string>> = {
  tr: { MT: "MT", ADET: "Adet", PAKET: "Paket" },
  en: { MT: "MT", ADET: "Pcs", PAKET: "Pack" },
};

export function formatRoll(value: number, unit: RollUnit | null | undefined, locale: Locale): string {
  return `${value} ${ROLL_UNIT_LABELS[locale][unit ?? "MT"]}`;
}

/** Sitedeki "kaç top?" hesabı yalnızca metre bazlı ürünlerde geçerli. */
export function meterRollLength(p: { rollLength?: number | null; rollUnit?: RollUnit | null }): number | null {
  return (p.rollUnit ?? "MT") === "MT" ? (p.rollLength ?? null) : null;
}
