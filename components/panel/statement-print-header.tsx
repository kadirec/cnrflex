import { formatDateTr, formatMoney, sideLabels, todayIso } from "@/lib/customer-calc";
import type { Customer } from "@/lib/db/schema";
import type { CustomerSummary } from "@/lib/customers";
import type { ResolvedSettings } from "@/lib/settings";
import { siteConfig } from "@/lib/site";

/** Yalnızca yazdırırken görünen kurumsal ekstre başlığı. */
export function StatementPrintHeader({
  customer,
  summary,
  company,
}: {
  customer: Customer;
  summary: CustomerSummary;
  company: Pick<ResolvedSettings, "addressTr" | "contactPhone" | "contactEmail">;
}) {
  const L = sideLabels(customer.kind);
  const website = `www.${siteConfig.url.replace(/^https?:\/\/(www\.)?/, "")}`;
  const contacts = customer.contacts.map((c) => [c.name, c.phone].filter(Boolean).join(" · ")).filter(Boolean);
  const balanceLabel =
    summary.balance > 0.009 ? `Bakiye (${L.balancePos})` : summary.balance < -0.009 ? `Bakiye (${L.balanceNeg})` : "Bakiye";

  return (
    <div className="hidden print:block text-slate-900">
      <div className="flex items-center justify-between gap-6 pb-3">
        {/* next/image tembel yükleme yaptığı için yazdırmada boş çıkabiliyor */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt={siteConfig.name} className="h-16 w-auto" />
        <div className="max-w-[300px] text-right text-[10px] leading-relaxed text-slate-600">
          <div>{company.addressTr}</div>
          <div>
            {company.contactPhone} · {company.contactEmail}
          </div>
          <div className="text-xs font-bold text-brand-950">{website}</div>
        </div>
      </div>

      <div className="flex items-center justify-between bg-brand-950 px-3 py-2 text-white">
        <div className="text-sm font-bold uppercase tracking-wider">Cari Hesap Ekstresi</div>
        <div className="text-[11px]">Düzenleme tarihi: {formatDateTr(todayIso())}</div>
      </div>

      <div className="border-x border-b border-slate-300 px-3 py-2 text-[11px] leading-relaxed">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{L.side} Carisi</div>
        <div className="text-sm font-bold">{customer.name}</div>
        {customer.code && <div>Cari kodu: {customer.code}</div>}
        {(customer.address || customer.city) && <div>{[customer.address, customer.city].filter(Boolean).join(", ")}</div>}
        {contacts.length > 0 && <div>Yetkili: {contacts.join(" / ")}</div>}
        {(customer.taxOffice || customer.taxNumber) && (
          <div>
            Vergi dairesi: {customer.taxOffice || "—"} · Vergi no: {customer.taxNumber || "—"}
          </div>
        )}
      </div>

      <div className="mt-2 grid grid-cols-4 border-l border-t border-slate-300">
        <Box label={L.totalDocs} value={summary.salesTotal} />
        <Box label="İade" value={summary.returnsTotal} />
        <Box label={L.paid} value={summary.paymentsTotal} />
        <Box label={balanceLabel} value={Math.abs(summary.balance)} strong />
      </div>
      {summary.pendingOrdersTotal > 0 && (
        <div className="mt-1 text-[10px] text-slate-500">
          Bekleyen sipariş: {formatMoney(summary.pendingOrdersTotal)} (bakiyeye dahil değildir)
        </div>
      )}
    </div>
  );
}

function Box({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={`border-b border-r border-slate-300 px-3 py-1.5 ${strong ? "bg-slate-200" : ""}`}>
      <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="text-sm font-bold tabular-nums">{formatMoney(value)}</div>
    </div>
  );
}
