"use client";

import { useMemo, useRef, useState, useSyncExternalStore, useTransition, useEffect } from "react";
import { OfferSettingsFields, DecimalInput, Field } from "@/components/panel/offer-settings-fields";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Search, Trash2, Save, FileDown, PackagePlus, Settings2, Eye, ImagePlus, Loader2, X, ShoppingCart } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ROLL_UNITS, ROLL_UNIT_LABELS, type RollUnit } from "@/lib/units";
import { saveOffer } from "@/lib/actions-offers";
import { clearOfferDraft, offerDraftKey, readOfferDraft, writeOfferDraft } from "@/lib/offer-draft-storage";
import { uploadImage } from "@/lib/actions-upload";
import type { OfferDraft, OfferProductOption } from "@/lib/offers";
import type { OfferCurrency, OfferItem } from "@/lib/db/schema";
import {
  cardUnitPrice,
  CURRENCY_SYMBOLS,
  computeOffer,
  formatMoney,
  formatPercent,
  formatQuantity,
  formatRate,
  lineTotal,
  unitLabel,
} from "@/lib/offer-calc";

type Props = {
  offerId?: number;
  initial: OfferDraft;
  products: OfferProductOption[];
};

const noopSubscribe = () => () => {};

export function OfferForm(props: Props) {
  // Yedek yalnızca tarayıcıda okunabilir; yüklenince form yedekle yeniden kurulur
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return <OfferEditor key={isClient ? "client" : "server"} {...props} isClient={isClient} />;
}

function OfferEditor({ offerId, initial, products, isClient }: Props & { isClient: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const storageKey = offerDraftKey(offerId, initial.sourceQuoteId);
  // Yeni teklifin başlangıcı (tarih, varsayılanlar) günden güne değiştiği için sürüm kontrolü yalnızca kayıtlıda
  const base = offerId ? JSON.stringify(initial) : null;
  const [restored] = useState(() => (isClient ? readOfferDraft(storageKey, base) : null));
  const [showRestored, setShowRestored] = useState(restored !== null);
  const [draft, setDraft] = useState<OfferDraft>(restored ?? initial);
  const [dirty, setDirty] = useState(restored !== null);
  // Satır anahtarları: görsel yüklenirken satır silinse/eklense de doğru satır güncellensin
  const [rowKeys, setRowKeys] = useState<string[]>(() => draft.items.map((_, i) => `row-${i}`));
  const [uploading, setUploading] = useState<string[]>([]);
  const rowKeysRef = useRef(rowKeys);
  useEffect(() => {
    rowKeysRef.current = rowKeys;
  }, [rowKeys]);

  useEffect(() => {
    if (dirty) writeOfferDraft(storageKey, base, draft);
  }, [dirty, draft, storageKey, base]);

  // Yenileme / sekme kapatmada tarayıcı uyarsın
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const discardDraft = () => {
    clearOfferDraft(storageKey);
    setDraft(initial);
    setRowKeys(initial.items.map(() => crypto.randomUUID()));
    setDirty(false);
    setShowRestored(false);
  };

  const s = draft.settings;
  const currency = s.currency ?? "TRY";
  const symbol = CURRENCY_SYMBOLS[currency];
  const money = (n: number) => formatMoney(n, currency);
  const calc = useMemo(() => computeOffer(draft.items, s), [draft.items, s]);

  const set = <K extends keyof OfferDraft>(key: K, value: OfferDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setDirty(true);
  };
  const updateItem = (i: number, patch: Partial<OfferItem>) =>
    set(
      "items",
      draft.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)),
    );

  const addRow = (item: OfferItem) => {
    setRowKeys((keys) => [...keys, crypto.randomUUID()]);
    set("items", [...draft.items, item]);
  };

  const removeRow = (i: number) => {
    setRowKeys((keys) => keys.filter((_, idx) => idx !== i));
    set("items", draft.items.filter((_, idx) => idx !== i));
  };

  const uploadRowImage = async (key: string, file: File) => {
    setUploading((u) => [...u, key]);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await uploadImage(fd);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const i = rowKeysRef.current.indexOf(key);
      if (i < 0) return;
      setDraft((d) => ({
        ...d,
        items: d.items.map((it, idx) => (idx === i ? { ...it, image: res.url } : it)),
      }));
      setDirty(true);
    } catch {
      toast.error("Görsel yüklenemedi");
    } finally {
      setUploading((u) => u.filter((k) => k !== key));
    }
  };

  const addProduct = (p: OfferProductOption) =>
    addRow(
      {
        productId: p.id,
        code: p.code,
        name: p.name,
        image: p.image,
        quantity: 0,
        unit: p.rollUnit,
        packageSize: p.rollLength,
        packageUnit: p.rollUnit,
        unitPrice: 0,
      },
    );

  const addCustomRow = () => addRow({ code: "", name: "", quantity: 0, unitPrice: 0, packageSize: null });

  const onSave = () => {
    startTransition(async () => {
      const res = await saveOffer(draft, offerId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(offerId ? "Teklif güncellendi" : "Teklif kaydedildi");
      setDirty(false);
      setShowRestored(false);
      clearOfferDraft(storageKey);
      if (!offerId) router.push(`/panel/quotes/offers/${res.id}`);
      else router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {showRestored && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>
            <strong>Bu teklif kaydedilmedi.</strong> Yazdıklarınız geri yüklendi; kaydetmek ister misiniz?
          </span>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={onSave} disabled={pending || uploading.length > 0}>
              <Save /> {pending ? "Kaydediliyor…" : "Kaydet"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={discardDraft}>
              {offerId ? "Değişiklikleri sil" : "Sil, boş başla"}
            </Button>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Müşteri Bilgileri</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Müşteri / Firma *">
              <Input value={draft.customerName} onChange={(e) => set("customerName", e.target.value)} />
            </Field>
            <Field label="Yetkili Kişi (Ad Soyad)">
              <Input value={draft.contactPerson} onChange={(e) => set("contactPerson", e.target.value)} />
            </Field>
            <Field label="Telefon">
              <Input value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
            </Field>
            <Field label="E-posta">
              <Input type="email" value={draft.email} onChange={(e) => set("email", e.target.value)} />
            </Field>
            <Field label="Vergi Dairesi">
              <Input value={draft.taxOffice} onChange={(e) => set("taxOffice", e.target.value)} />
            </Field>
            <Field label="Vergi No">
              <Input value={draft.taxNumber} onChange={(e) => set("taxNumber", e.target.value)} />
            </Field>
            <Field label="Adres" className="sm:col-span-2">
              <Input value={draft.address} onChange={(e) => set("address", e.target.value)} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Teklif</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Teklif Tarihi">
              <Input type="date" value={draft.offerDate} onChange={(e) => set("offerDate", e.target.value)} />
            </Field>
            <Field label="Notlar (her satır bir madde)">
              <Textarea rows={6} value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 flex-wrap">
          <CardTitle>Ürünler</CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              Para birimi
              <select
                value={currency}
                onChange={(e) => set("settings", { ...s, currency: e.target.value as OfferCurrency })}
                className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm font-semibold text-slate-900"
              >
                <option value="TRY">TL (₺)</option>
                <option value="USD">Dolar ($)</option>
              </select>
            </label>
            <ProductPicker products={products} onPick={addProduct} />
            <Button type="button" variant="outline" onClick={addCustomRow}>
              <PackagePlus /> Serbest Satır
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {draft.items.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 border border-dashed rounded-lg">
              Katalogdan ürün arayıp ekleyin.
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2">
              <table className="w-full text-sm min-w-[1100px]">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wider text-slate-500 text-left align-bottom">
                    <th className="px-2 py-2 w-14">Görsel</th>
                    <th className="px-2 py-2 w-36">Ürün Kodu</th>
                    <th className="px-2 py-2">Ürün Adı / Açıklama</th>
                    <ColumnHead className="w-40" title="Paket Bilgisi" hint="Sadece bilgi" />
                    <ColumnHead className="w-44" title="Sipariş Miktarı" hint="Miktar ve birimi" />
                    <ColumnHead className="w-32" title={`Birim Fiyat ${symbol}`} hint="Peşin, KDV hariç" />
                    {s.showCard &&
                      s.installments.map((inst) => (
                        <ColumnHead
                          key={inst.count}
                          className="w-24"
                          title={`${inst.count} Taksit ${symbol}`}
                          hint="Kart birim fiyatı"
                        />
                      ))}
                    <ColumnHead className="w-32 text-right" title="Tutar" hint="Peşin, KDV hariç" />
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {draft.items.map((it, i) => (
                    <tr key={rowKeys[i]} className="border-t border-slate-100 align-top">
                      <td className="px-2 py-2">
                        <RowImage
                          image={it.image ?? null}
                          busy={uploading.includes(rowKeys[i])}
                          onFile={(file) => uploadRowImage(rowKeys[i], file)}
                          onRemove={() => updateItem(i, { image: null })}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input value={it.code} onChange={(e) => updateItem(i, { code: e.target.value })} />
                      </td>
                      <td className="px-2 py-2">
                        <Textarea
                          rows={2}
                          className="min-h-0 text-sm"
                          value={it.name}
                          onChange={(e) => updateItem(i, { name: e.target.value })}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex gap-1">
                          <DecimalInput
                            value={it.packageSize ?? null}
                            placeholder="Boş"
                            onChange={(v) => updateItem(i, { packageSize: v })}
                          />
                          <UnitSelect
                            label="Paket bilgisi birimi"
                            value={it.packageUnit}
                            onChange={(packageUnit) => updateItem(i, { packageUnit })}
                          />
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex gap-1">
                          <DecimalInput value={it.quantity} onChange={(v) => updateItem(i, { quantity: v ?? 0 })} />
                          <UnitSelect
                            label="Sipariş birimi"
                            value={it.unit}
                            onChange={(unit) => updateItem(i, { unit })}
                          />
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <DecimalInput value={it.unitPrice} onChange={(v) => updateItem(i, { unitPrice: v ?? 0 })} />
                        <div className="mt-1 text-[11px] text-slate-500">1 {unitLabel(it)} fiyatı</div>
                      </td>
                      {s.showCard &&
                        s.installments.map((inst) => {
                          const key = String(inst.count);
                          const manual = it.cardPrices?.[key];
                          return (
                            <td key={inst.count} className="px-2 py-2">
                              <DecimalInput
                                value={manual ?? null}
                                placeholder={cardUnitPrice({ ...it, cardPrices: undefined }, inst).toFixed(2).replace(".", ",")}
                                onChange={(v) => {
                                  const next = { ...(it.cardPrices ?? {}) };
                                  if (v == null || v <= 0) delete next[key];
                                  else next[key] = v;
                                  updateItem(i, { cardPrices: next });
                                }}
                              />
                            </td>
                          );
                        })}
                      <td className="px-2 py-2 text-right font-medium tabular-nums pt-4">
                        {money(lineTotal(it))}
                        <div className="mt-1 text-[11px] font-normal text-slate-500">
                          {formatQuantity(it)} × {money(it.unitPrice)}
                        </div>
                      </td>
                      <td className="py-2">
                        <button
                          type="button"
                          onClick={() => removeRow(i)}
                          className="mt-1 inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                          aria-label="Satırı sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-2 mt-3 space-y-1 text-xs text-slate-500">
                <p>
                  <span className="font-semibold text-slate-700">Tutar = Sipariş Miktarı × Birim Fiyat.</span> Birim
                  fiyatı, sipariş biriminin (MT, Adet veya Paket) 1 tanesi için girin.
                </p>
                <p>Paket Bilgisi yalnızca teklifte ve PDF&apos;te gösterilir, hesaba katılmaz.</p>
                <p>Para birimini değiştirmek girilmiş fiyatları çevirmez; fiyatlar {symbol} cinsinden okunur.</p>
                {s.showCard && <p>Taksit fiyatları boş bırakılırsa birim fiyata taksit oranı eklenir (gri değer).</p>}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3 pt-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Ödeme Ayarları</h2>
          <p className="text-xs text-slate-500">
            Varsayılanlar Teklif Ayarları&apos;ndan gelir; burada yapılan değişiklik yalnızca bu teklifi etkiler.
          </p>
        </div>
        <a
          href="/panel/quotes/offers/settings"
          target="_blank"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-brand-900"
        >
          <Settings2 className="w-3.5 h-3.5" /> Teklif Ayarları
        </a>
      </div>
      <OfferSettingsFields settings={s} onChange={(next) => set("settings", next)} />

      <Card>
        <CardHeader>
          <CardTitle>Hesap Özeti</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <SummaryTable
            title="Peşin / Kredi Kartı"
            columns={["Peşin", ...(s.showCard ? calc.card.map((c) => `${c.count} Taksit K.K`) : [])]}
            rows={[
              ["Toplam (KDV Hariç)", [calc.cash.subtotal, ...(s.showCard ? calc.card.map((c) => c.subtotal) : [])].map(money)],
              [`KDV (%${s.vatRate})`, [calc.cash.vat, ...(s.showCard ? calc.card.map((c) => c.vat) : [])].map(money)],
              ["Genel Toplam", [calc.cash.total, ...(s.showCard ? calc.card.map((c) => c.total) : [])].map(money), true],
            ]}
          />
          {s.showDeferred && calc.deferred.length > 0 && (
            <SummaryTable
              title={`${s.deferredLabel} ile Ödeme`}
              columns={calc.deferred.map((_, i) => `${s.deferredLabel} Vadesi ${i + 1}`)}
              rows={[
                ["Vade (Gün)", calc.deferred.map((d) => `${d.days} gün`)],
                ["Vade Farkı", calc.deferred.map((d) => formatPercent(d.rate))],
                ["Toplam (KDV Hariç)", calc.deferred.map((d) => money(d.subtotal))],
                ["KDV", calc.deferred.map((d) => money(d.vat))],
                ["Genel Toplam", calc.deferred.map((d) => money(d.total)), true],
                [`Peşinat (${formatRate(s.downPaymentRate)})`, calc.deferred.map((d) => money(d.downPayment))],
                [`${s.deferredLabel} Yazılacak Tutar`, calc.deferred.map((d) => money(d.remaining)), true],
              ]}
            />
          )}
        </CardContent>
      </Card>

      <div className="sticky bottom-0 -mx-6 lg:-mx-8 px-6 lg:px-8 py-3 bg-white/90 backdrop-blur border-t border-slate-200 flex items-center justify-end gap-2">
        {offerId && (
          <a
            href={`/panel/quotes/offers/${offerId}/pdf?inline=1`}
            target="_blank"
            rel="noopener"
            onClick={(e) => {
              if (dirty) {
                e.preventDefault();
                toast.warning("Kaydedilmemiş değişiklikler var. Önizleme için önce kaydedin.");
              }
            }}
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            <Eye /> Önizle
          </a>
        )}
        {offerId && (
          <a
            href={`/panel/quotes/offers/${offerId}/pdf`}
            onClick={(e) => {
              if (dirty) {
                e.preventDefault();
                toast.warning("Kaydedilmemiş değişiklikler var. PDF için önce kaydedin.");
              }
            }}
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            <FileDown /> PDF İndir
          </a>
        )}
        {offerId && (
          <a
            href={`/panel/quotes/offers/${offerId}/convert`}
            onClick={(e) => {
              if (dirty || uploading.length > 0) {
                e.preventDefault();
                toast.warning("Kaydedilmemiş değişiklikler var. Satışa dönüştürmek için önce kaydedin.");
              }
            }}
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            <ShoppingCart /> Satışa Dönüştür
          </a>
        )}
        <Button type="button" size="lg" onClick={onSave} disabled={pending || uploading.length > 0}>
          <Save /> {pending ? "Kaydediliyor…" : offerId ? "Kaydet" : "Teklifi Kaydet"}
        </Button>
      </div>
    </div>
  );
}

function RowImage({
  image,
  busy,
  onFile,
  onRemove,
}: {
  image: string | null;
  busy: boolean;
  onFile: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const label = image ? "Görseli değiştir" : "Görsel ekle";

  return (
    <div className="relative w-10 h-10">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        title={label}
        aria-label={label}
        className={cn(
          "relative grid w-10 h-10 place-items-center overflow-hidden rounded bg-slate-100 text-slate-400 hover:text-brand-600 hover:ring-2 hover:ring-brand-300",
          !image && "border border-dashed border-slate-300",
        )}
      >
        {busy ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : image ? (
          <Image src={image} alt="" fill sizes="40px" className="object-cover" />
        ) : (
          <ImagePlus className="w-4 h-4" />
        )}
      </button>
      {image && !busy && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Görseli kaldır"
          title="Görseli kaldır"
          className="absolute -top-1.5 -right-1.5 grid w-4 h-4 place-items-center rounded-full bg-white text-slate-500 shadow ring-1 ring-slate-200 hover:text-red-600"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

function ColumnHead({ title, hint, className }: { title: string; hint: string; className?: string }) {
  return (
    <th className={cn("px-2 py-2", className)}>
      {title}
      <span className="block text-[10px] font-normal normal-case tracking-normal text-slate-400">{hint}</span>
    </th>
  );
}

function UnitSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: RollUnit | undefined;
  onChange: (unit: RollUnit) => void;
}) {
  return (
    <select
      value={value ?? "MT"}
      onChange={(e) => onChange(e.target.value as RollUnit)}
      aria-label={label}
      className="h-8 shrink-0 rounded-lg border border-input bg-transparent px-1.5 text-sm"
    >
      {ROLL_UNITS.map((u) => (
        <option key={u} value={u}>
          {ROLL_UNIT_LABELS.tr[u]}
        </option>
      ))}
    </select>
  );
}

export function ProductPicker({
  products,
  onPick,
}: {
  products: OfferProductOption[];
  onPick: (p: OfferProductOption) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const results = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("tr");
    const list = needle
      ? products.filter(
          (p) =>
            p.code.toLocaleLowerCase("tr").includes(needle) ||
            p.name.toLocaleLowerCase("tr").includes(needle) ||
            p.categoryName.toLocaleLowerCase("tr").includes(needle),
        )
      : products;
    return list.slice(0, 40);
  }, [q, products]);

  return (
    <div ref={boxRef} className="relative w-full sm:w-96">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
      <Input
        value={q}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        placeholder="Ürün kodu veya adıyla ara…"
        className="pl-9"
      />
      {open && (
        <div className="absolute z-30 mt-1 w-full max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {results.length === 0 ? (
            <div className="p-4 text-sm text-slate-500">Sonuç yok</div>
          ) : (
            results.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onPick(p);
                  setQ("");
                  setOpen(false);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-slate-50"
              >
                <div className="relative w-9 h-9 shrink-0 rounded bg-slate-100 overflow-hidden">
                  {p.image && <Image src={p.image} alt="" fill sizes="36px" className="object-cover" />}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-mono text-slate-500">{p.code}</div>
                  <div className="text-sm text-slate-900 truncate">{p.name}</div>
                </div>
                <div className="ml-auto text-[10px] text-slate-400 shrink-0">{p.categoryName}</div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function SummaryTable({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: [string, string[], boolean?][];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
        <thead>
          <tr className="bg-brand-950 text-white text-xs">
            <th className="px-3 py-2 text-left uppercase">{title}</th>
            {columns.map((c) => (
              <th key={c} className="px-3 py-2 text-right font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, values, strong]) => (
            <tr key={label} className={cn("border-t border-slate-100", strong && "bg-slate-50 font-semibold")}>
              <td className="px-3 py-2 text-slate-700">{label}</td>
              {values.map((v, i) => (
                <td key={i} className="px-3 py-2 text-right tabular-nums">
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
