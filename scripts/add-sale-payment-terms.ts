import { neon } from "@neondatabase/serverless";

/** customer_sales tablosuna ödeme tipi, taksit, vade ve vade farkı kolonlarını ekler (idempotent). */
async function main() {
  const sql = neon(process.env.DATABASE_URL!);
  await sql`
    ALTER TABLE customer_sales
      ADD COLUMN IF NOT EXISTS payment_method text,
      ADD COLUMN IF NOT EXISTS installments integer,
      ADD COLUMN IF NOT EXISTS term_days integer,
      ADD COLUMN IF NOT EXISTS financing_fee numeric(14,2) NOT NULL DEFAULT 0`;
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM customer_sales`;
  console.log("customer_sales ödeme kolonları hazır, kayıt sayısı:", n);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
