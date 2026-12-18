import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { JsonLd } from "@/components/ui/JsonLd";
import { CtaSection } from "@/components/shared/CtaSection";
import { PageHeader } from "@/components/shared/PageHeader";
import { ServiceCard } from "@/components/shared/ServiceCard";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { href } from "@/i18n/routes";
import { listServices } from "@/lib/data/services";
import { getPage } from "@/lib/data/pages";
import { getSettings } from "@/lib/data/settings";
import { breadcrumbSchema, graph, webPageSchema } from "@/lib/jsonld";
import { absoluteUrl, buildMetadata } from "@/lib/seo";

export const revalidate = 600;

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "tr";
  const [page, settings] = await Promise.all([getPage(locale, "services"), getSettings(locale)]);
  if (!page) return {};

  return buildMetadata({
    locale,
    routeKey: "services",
    title: page.seo_title ?? page.title,
    description: page.seo_description ?? settings.general.description,
    siteName: settings.general.siteName,
    ogImage: settings.media.defaultOgImageUrl || null,
  });
}

export default async function ServicesPage({ params }: Params) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;

  const dict = getDictionary(locale);
  const [page, services, settings] = await Promise.all([
    getPage(locale, "services"),
    listServices(locale),
    getSettings(locale),
  ]);
  if (!page) notFound();

  const url = absoluteUrl(href(locale, "services"));

  return (
    <>
      <JsonLd
        data={graph(
          webPageSchema({
            locale,
            url,
            name: page.title,
            description: page.seo_description ?? "",
            updatedAt: page.updated_at,
          }),
          breadcrumbSchema([
            { name: dict.common.breadcrumbHome, url: absoluteUrl(href(locale, "home")) },
            { name: page.title, url },
          ]),
          {
            "@type": "ItemList",
            itemListElement: services.map((service, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: service.title,
              url: absoluteUrl(href(locale, "services", service.slug)),
            })),
          },
        )}
      />
      <PageHeader
        eyebrow={page.eyebrow}
        title={page.title}
        subtitle={page.subtitle}
        breadcrumb={{
          items: [
            { label: dict.common.breadcrumbHome, href: href(locale, "home") },
            { label: page.title },
          ],
          label: dict.common.breadcrumbLabel,
        }}
      />
      <Container className="py-14 sm:py-16">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <ServiceCard
              key={service.id}
              title={service.title}
              description={service.short_description}
              href={href(locale, "services", service.slug)}
              cta={dict.common.learnMore}
            />
          ))}
        </div>
        <div className="mt-12 rounded-2xl border border-ink-200/70 bg-sand-50 p-7 sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ice-700">
            {dict.home.coachingEyebrow}
          </p>
          <h2 className="mt-2 font-serif text-2xl text-ink-900 sm:text-[1.75rem]">
            {dict.home.coachingTitle}
          </h2>
          <p className="mt-3 max-w-2xl text-[1rem] leading-relaxed text-ink-600">
            {dict.home.coachingLead}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href={href(locale, "coaching")}>
              {dict.home.coachingPrimaryCta}
            </ButtonLink>
            <ButtonLink href={href(locale, "appointment")} variant="secondary">
              {dict.home.coachingSecondaryCta}
            </ButtonLink>
          </div>
        </div>
      </Container>
      <CtaSection
        title={settings.home.ctaTitle}
        body={settings.home.ctaBody}
        ctaLabel={settings.home.ctaLabel}
        ctaHref={href(locale, "appointment")}
        secondaryLabel={dict.nav.faq}
        secondaryHref={href(locale, "faq")}
      />
    </>
  );
}
