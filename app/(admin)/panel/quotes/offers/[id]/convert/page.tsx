import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/panel/page-header";
import { OfferConvertForm } from "@/components/panel/offer-convert-form";
import { getOffer } from "@/lib/offers";
import { listCustomerOptions, listSalesByOffer } from "@/lib/customers";
import { offerCurrency, offerSaleOptions } from "@/lib/offer-to-sale";
import { formatMoney, formatOfferNo } from "@/lib/offer-calc";
import { formatSaleNo } from "@/lib/customer-calc";

export const metadata = { title: "Satışa Dönüştür — Panel" };

const normalize = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");

export default async function ConvertOfferPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [offer, customers, sales] = await Promise.all([getOffer(id), listCustomerOptions("customer"), listSalesByOffer(id)]);
  if (!offer) notFound();

  const match = customers.find((c) => normalize(c.name) === normalize(offer.customerName));

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <PageHeader
        title="Teklifi Satışa Dönüştür"
        description={`${formatOfferNo(offer.id, offer.offerDate)} · ${offer.customerName}`}
        backHref={`/panel/quotes/offers/${offer.id}`}
      />
      {sales.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="font-semibold">Bu tekliften daha önce satış oluşturulmuş. Yenisini açarsanız ikinci bir kayıt olur.</div>
          <ul className="mt-1 space-y-0.5">
            {sales.map((s) => (
              <li key={s.id}>
                <Link href={`/panel/customers/${s.customerId}/sales/${s.id}`} className="underline">
                  {formatSaleNo(s.id, s.saleDate)}
                </Link>{" "}
                · {formatMoney(s.total)}
              </li>
            ))}
          </ul>
        </div>
      )}
      <OfferConvertForm
        offerId={offer.id}
        customers={customers}
        defaultCustomerId={match?.id ?? null}
        options={offerSaleOptions(offer)}
        currency={offerCurrency(offer)}
        newCustomer={{
          name: offer.customerName,
          contact: offer.contactPerson ?? "",
          phone: offer.phone ?? "",
          email: offer.email ?? "",
          address: offer.address ?? "",
          taxOffice: offer.taxOffice ?? "",
          taxNumber: offer.taxNumber ?? "",
        }}
      />
    </div>
  );
}
