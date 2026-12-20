import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/panel/page-header";
import { SaleForm } from "@/components/panel/sale-form";
import { getCustomer } from "@/lib/customers";
import { getOffer, getOfferDefaults, listOfferProducts } from "@/lib/offers";
import { offerCurrency, offerToSaleDraft } from "@/lib/offer-to-sale";
import { sideLabels, todayIso } from "@/lib/customer-calc";

export const metadata = { title: "Yeni Satış — Panel" };

export default async function NewSalePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ offer?: string; option?: string; rate?: string }>;
}) {
  const { id: idRaw } = await params;
  const id = Number(idRaw);
  if (!Number.isInteger(id)) notFound();
  const [customer, products, defaults] = await Promise.all([
    getCustomer(id),
    listOfferProducts(),
    getOfferDefaults(),
  ]);
  if (!customer) notFound();

  const query = await searchParams;
  const offerId = Number(query.offer);
  const offer = customer.kind === "customer" && Number.isInteger(offerId) && offerId > 0 ? await getOffer(offerId) : undefined;
  // Dövizli teklif kursuz satışa aktarılamaz; kur girilen ekrana geri dön
  const rate = offer && offerCurrency(offer) !== "TRY" ? Number(query.rate) : 1;
  if (offer && !(Number.isFinite(rate) && rate > 0)) redirect(`/panel/quotes/offers/${offer.id}/convert`);
  const blank = {
    saleDate: todayIso(),
    kind: "sale" as const,
    status: "delivered" as const,
    items: [],
    vatRate: 0,
    notes: "",
    paymentMethod: null,
    installments: null,
    termDays: null,
    financingFee: 0,
  };

  return (
    <div className="max-w-7xl mx-auto">
      <PageHeader
        title={`Yeni ${sideLabels(customer.kind).newDoc}`}
        description={customer.name}
        backHref={`/panel/customers/${id}`}
      />
      <SaleForm
        customerId={id}
        side={customer.kind}
        products={products}
        rates={defaults.settings}
        initial={offer ? offerToSaleDraft(offer, query.option ?? "cash", todayIso(), rate) : blank}
      />
    </div>
  );
}
