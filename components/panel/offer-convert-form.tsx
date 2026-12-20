"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { saveCustomer } from "@/lib/actions-customers";
import { EMPTY_CUSTOMER } from "@/lib/customer-calc";
import { formatMoney } from "@/lib/offer-calc";
import { DecimalInput } from "@/components/panel/offer-settings-fields";
import type { OfferCurrency } from "@/lib/db/schema";
import type { CustomerOption } from "@/lib/customers";
import type { OfferSaleOption } from "@/lib/offer-to-sale";

const NEW = "new";

export function OfferConvertForm({
  offerId,
  customers,
  defaultCustomerId,
  options,
  currency,
  newCustomer,
}: {
  currency: OfferCurrency;
  offerId: number;
  customers: CustomerOption[];
  defaultCustomerId: number | null;
  options: OfferSaleOption[];
  newCustomer: {
    name: string;
    contact: string;
    phone: string;
    email: string;
    address: string;
    taxOffice: string;
    taxNumber: string;
  };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [customer, setCustomer] = useState(defaultCustomerId ? String(defaultCustomerId) : "");
  const [option, setOption] = useState(options[0].key);
  const [rate, setRate] = useState<number | null>(null);
  const foreign = currency !== "TRY";

  const onContinue = () =>
    startTransition(async () => {
      let customerId = Number(customer);
      if (customer === NEW) {
        const { contact, phone, ...rest } = newCustomer;
        const res = await saveCustomer({ ...EMPTY_CUSTOMER, ...rest, contacts: [{ name: contact, phone }] });
        if (!res.ok) return void toast.error(res.error);
        customerId = res.id;
        setCustomer(String(res.id));
        toast.success("Cari oluşturuldu");
      }
      const query = new URLSearchParams({ offer: String(offerId), option, ...(foreign && { rate: String(rate) }) });
      router.push(`/panel/customers/${customerId}/sales/new?${query}`);
    });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>1. Cari</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <select
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            aria-label="Cari"
            className="h-9 w-full rounded-lg border border-input bg-transparent px-2 text-sm"
          >
            <option value="">Cari seçin…</option>
            {!defaultCustomerId && <option value={NEW}>+ Yeni cari oluştur: {newCustomer.name}</option>}
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.code ? ` (${c.code})` : ""}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500">
            {defaultCustomerId
              ? "Teklifteki müşteri adıyla eşleşen cari seçildi."
              : "Aynı adla cari bulunamadı. Listeden seçin ya da teklifteki bilgilerle yeni cari oluşturun."}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Müşterinin kabul ettiği ödeme seçeneği</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {options.map((o) => (
            <label
              key={o.key}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm",
                option === o.key ? "border-brand-900 bg-brand-50" : "border-slate-200 hover:border-slate-300",
              )}
            >
              <input type="radio" name="option" checked={option === o.key} onChange={() => setOption(o.key)} />
              <span className="flex-1 font-medium text-slate-900">
                {o.label}
                {!o.inOffer && <span className="ml-2 text-xs font-normal text-slate-400">teklifte gösterilmedi</span>}
              </span>
              <span className="text-right tabular-nums font-semibold">
                {formatMoney(o.total, currency)}
                {foreign && rate ? (
                  <span className="block text-xs font-normal text-slate-500">≈ {formatMoney(o.total * rate)}</span>
                ) : null}
              </span>
            </label>
          ))}
          <p className="text-xs text-slate-500">
            Tutarlar KDV dahil genel toplamdır. Çek / senet vade farkı bu teklifin aylık oranıyla hesaplanır.
          </p>
        </CardContent>
      </Card>

      {foreign && (
        <Card>
          <CardHeader>
            <CardTitle>3. Döviz kuru</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-900">
              1 {currency} =
              <DecimalInput value={rate} onChange={setRate} placeholder="Kuru girin" className="w-40" />
              TL
            </label>
            <p className="text-xs text-slate-500">
              Cari hesaplar TL tutulur; satış fiyatları bu kurla TL&apos;ye çevrilir. Kur satışın notuna yazılır.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <p className="text-xs text-slate-500">Satış, sonraki ekranda &quot;Kaydet&quot; dediğinizde oluşur.</p>
        <Button type="button" size="lg" onClick={onContinue} disabled={pending || !customer || (foreign && !rate)}>
          {pending ? "Hazırlanıyor…" : "Satış Formunu Aç"} <ArrowRight />
        </Button>
      </div>
    </>
  );
}
