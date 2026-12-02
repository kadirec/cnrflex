import { neon } from "@neondatabase/serverless";

/** products tablosuna roll_unit kolonunu ekler (idempotent, mevcut veriyi değiştirmez). */
async function main() {
  const sql = neon(process.env.DATABASE_URL!);
  await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS roll_unit text NOT NULL DEFAULT 'MT'`;
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM products`;
  console.log("products.roll_unit hazır, ürün sayısı:", n);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
