import { stripHtml } from "@/lib/sanitize";
import { defaultLocale, localePath, siteConfig, type Locale } from "@/lib/site";

type Alternates = {
  canonical: string;
  languages: Record<string, string>;
};

export function buildAlternates(locale: Locale, path: string): Alternates {
  return {
    canonical: localePath(locale, path),
    languages: {
      tr: localePath("tr", path),
      en: localePath("en", path),
      "x-default": localePath(defaultLocale, path),
    },
  };
}

export function canonicalUrl(locale: Locale, path: string): string {
  return `${siteConfig.url}${localePath(locale, path)}`;
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/** Açıklamayı arama sonucunda kesilmeyecek uzunluğa indirir; mümkünse cümle sonunda keser. */
export function clampDescription(text: string): string {
  if (text.length <= 160) return text;
  const head = text.slice(0, 161);
  const sentenceEnd = Math.max(...[". ", "? ", "! "].map((end) => head.lastIndexOf(end)));
  if (sentenceEnd >= 90) return head.slice(0, sentenceEnd + 1);
  return `${text.slice(0, 157).replace(/\s+\S*$/, "").replace(/[,;:.–-]+$/, "")}…`;
}

/** Düz metin ürün açıklaması. */
export function productMetaDescription(input: { name: string; code: string; category: string; html: string }): string {
  const body = stripHtml(input.html.replace(/</g, " <"))
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m])
    // Teknik bölüm başlığı arama sonucunda bilgi vermiyor
    .replace(/^(Geometrik Tasarım|Geometric Design)[^:]{0,40}:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const text = `${input.name} (${input.code}) – ${input.category}. ${body}`.trim();
  return clampDescription(text);
}
