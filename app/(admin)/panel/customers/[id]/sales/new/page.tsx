import { notFound } from "next/navigation";
import { PageHeader } from "@/components/panel/page-header";
import { SaleForm } from "@/components/panel/sale-form";
import { getCustomer } from "@/lib/customers";
import { getOfferDefaults, listOfferProducts } from "@/lib/offers";
import { sideLabels, todayIso } from "@/lib/customer-calc";

export const metadata = { title: "Yeni Satış — Panel" };

export default async function NewSalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idRaw } = await params;
  const id = Number(idRaw);
  if (!Number.isInteger(id)) notFound();
  const [customer, products, defaults] = await Promise.all([
    getCustomer(id),
    listOfferProducts(),
    getOfferDefaults(),
  ]);
  if (!customer) notFound();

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
        initial={{
          saleDate: todayIso(),
          kind: "sale",
          status: "delivered",
          items: [],
          vatRate: 0,
          notes: "",
          paymentMethod: null,
          installments: null,
          termDays: null,
          financingFee: 0,
        }}
      />
    </div>
  );
}
