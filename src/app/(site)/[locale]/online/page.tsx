import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { ContentPage } from "@/components/shared/ContentPage";
import { CtaSection } from "@/components/shared/CtaSection";
import { JsonLd } from "@/components/ui/JsonLd";
import { getDictionary } from "@/i18n";
import { isLocale, type Locale } from "@/i18n/config";
import { href } from "@/i18n/routes";
import { getPage } from "@/lib/data/pages";
import { listServices } from "@/lib/data/services";
import { getSettings } from "@/lib/data/settings";
import {
  breadcrumbSchema,
  graph,
  professionalServiceSchema,
  webPageSchema,
} from "@/lib/jsonld";
import { absoluteUrl, buildMetadata } from "@/lib/seo";

export const revalidate = 600;

const ROUTE_KEY = "online" as const;
const PAGE_KEY = "online";
const ONLINE_COVER_IMAGE = "/images/online-danismanlik.jpg";

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "tr";
  const [page, settings] = await Promise.all([getPage(locale, PAGE_KEY), getSettings(locale)]);
  if (!page) return {};

  return buildMetadata({
    locale,
    routeKey: ROUTE_KEY,
    title: page.seo_title ?? page.title,
    description: page.seo_description ?? settings.general.description,
    siteName: settings.general.siteName,
    ogImage: page.og_image_url ?? settings.media.defaultOgImageUrl ?? ONLINE_COVER_IMAGE,
    noindex: page.noindex,
  });
}

export default async function Page({ params }: Params) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;

  const dict = getDictionary(locale);
  const [page, settings, services] = await Promise.all([
    getPage(locale, PAGE_KEY),
    getSettings(locale),
    listServices(locale),
  ]);
  if (!page) notFound();

  const expatService = services.find((s) => s.translation_key === "yurt-disinda-yasayanlar");
  const erasmusService = services.find((s) => s.translation_key === "erasmus-ogrencileri");
  const calendarHref =
    settings.contact.calendarUrl || `${href(locale, "appointment")}#saat-dilimi-takvimi`;
  const isExternalCalendar = Boolean(settings.contact.calendarUrl);

  const url = absoluteUrl(href(locale, ROUTE_KEY));

  return (
    <>
      <JsonLd
        data={graph(
          professionalServiceSchema(locale, settings),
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
        )}
      />
      <ContentPage
        page={page}
        breadcrumb={{
          items: [
            { label: dict.common.breadcrumbHome, href: href(locale, "home") },
            { label: page.title },
          ],
          label: dict.common.breadcrumbLabel,
        }}
        tocTitle={dict.blog.tocTitle}
        headerImage={{
          src: ONLINE_COVER_IMAGE,
          alt: dict.online.coverImageAlt,
        }}
      />

      <Container className="pb-4">
        <section className="rounded-3xl border border-ice-200/80 bg-ice-50/70 p-7 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ice-700">
            {dict.online.abroadEyebrow}
          </p>
          <h2 className="mt-2 max-w-2xl font-serif text-2xl text-ink-900 sm:text-[1.8rem]">
            {dict.online.abroadTitle}
          </h2>
          <p className="mt-3 max-w-2xl text-[1rem] leading-relaxed text-ink-600">
            {dict.online.abroadBody}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            {isExternalCalendar ? (
              <a
                href={calendarHref}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses("primary", "md")}
              >
                {dict.online.abroadCalendarCta}
              </a>
            ) : (
              <ButtonLink href={calendarHref} size="md">
                {dict.online.abroadCalendarCta}
              </ButtonLink>
            )}
            <ButtonLink href={href(locale, "contact")} variant="secondary" size="md">
              {dict.online.abroadContactCta}
            </ButtonLink>
          </div>

          {expatService || erasmusService ? (
            <div className="mt-7 grid gap-3 border-t border-ice-200/80 pt-6 sm:grid-cols-2">
              {expatService ? (
                <Link
                  href={href(locale, "services", expatService.slug)}
                  className="group flex items-center justify-between rounded-2xl border border-ink-200/70 bg-white px-5 py-4 text-[0.96rem] font-medium text-ink-800 transition-colors hover:border-ice-400 hover:text-ice-800"
                >
                  <span>{dict.online.abroadExpatLink}</span>
                  <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </Link>
              ) : null}
              {erasmusService ? (
                <Link
                  href={href(locale, "services", erasmusService.slug)}
                  className="group flex items-center justify-between rounded-2xl border border-ink-200/70 bg-white px-5 py-4 text-[0.96rem] font-medium text-ink-800 transition-colors hover:border-ice-400 hover:text-ice-800"
                >
                  <span>{dict.online.abroadErasmusLink}</span>
                  <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>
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
