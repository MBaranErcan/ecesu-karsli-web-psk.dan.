import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { JsonLd } from "@/components/ui/JsonLd";
import { Prose } from "@/components/ui/Prose";
import { BlogCard } from "@/components/shared/BlogCard";
import { CtaSection } from "@/components/shared/CtaSection";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableOfContents } from "@/components/shared/TableOfContents";
import { getDictionary, interpolate } from "@/i18n";
import { isLocale, locales, type Locale } from "@/i18n/config";
import { href } from "@/i18n/routes";
import { listPosts } from "@/lib/data/blog";
import { SERVICE_TO_CATEGORY } from "@/lib/data/relations";
import { getService, getServiceAlternates, listServices } from "@/lib/data/services";
import { getSettings } from "@/lib/data/settings";
import { breadcrumbSchema, graph, serviceSchema, webPageSchema } from "@/lib/jsonld";
import { absoluteUrl, buildMetadata } from "@/lib/seo";
import { extractToc } from "@/lib/markdown";
import { formatDate, readingMinutes } from "@/lib/utils";

export const revalidate = 600;

type Params = { params: Promise<{ locale: string; slug: string }> };

export async function generateStaticParams() {
  const entries = await Promise.all(
    locales.map(async (locale) => {
      const services = await listServices(locale);
      return services.map((service) => ({ locale, slug: service.slug }));
    }),
  );
  return entries.flat();
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : "tr";
  const [service, settings] = await Promise.all([getService(locale, slug), getSettings(locale)]);
  if (!service) return {};

  const slugByLocale = await getServiceAlternates(service.translation_key);

  return buildMetadata({
    locale,
    routeKey: "services",
    slugByLocale,
    title: service.seo_title ?? service.title,
    description: service.seo_description ?? service.short_description,
    siteName: settings.general.siteName,
    ogImage: service.og_image_url ?? settings.media.defaultOgImageUrl ?? null,
  });
}

export default async function ServiceDetailPage({ params }: Params) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;

  const service = await getService(locale, slug);
  if (!service) notFound();

  const dict = getDictionary(locale);
  const [settings, allServices, posts] = await Promise.all([
    getSettings(locale),
    listServices(locale),
    listPosts(locale),
  ]);

  const categoryKey = SERVICE_TO_CATEGORY[service.translation_key];
  const relatedPosts = (
    categoryKey
      ? posts.filter((post) => post.category?.translation_key === categoryKey)
      : []
  ).slice(0, 3);

  const otherServices = allServices.filter((item) => item.slug !== service.slug).slice(0, 3);
  const isExamService = service.translation_key === "sinav-kaygisi";
  const isAbroadService =
    service.translation_key === "yurt-disinda-yasayanlar" ||
    service.translation_key === "erasmus-ogrencileri";
  const calendarHref =
    settings.contact.calendarUrl || `${href(locale, "appointment")}#saat-dilimi-takvimi`;
  const isExternalCalendar = Boolean(settings.contact.calendarUrl);
  const baseToc = extractToc(service.body);
  const toc = isExamService
    ? [
        {
          id: "online-yks-lgs-koclugu",
          text: dict.services.examCoaching.tocLabel,
          level: 2 as const,
        },
        ...baseToc,
      ]
    : isAbroadService
      ? [
          {
            id: "esnek-saat-ve-tanisma-gorusmesi",
            text: dict.services.abroadSupport.tocLabel,
            level: 2 as const,
          },
          ...baseToc,
        ]
      : baseToc;
  const url = absoluteUrl(href(locale, "services", service.slug));
  const servicesUrl = absoluteUrl(href(locale, "services"));

  return (
    <>
      <JsonLd
        data={graph(
          serviceSchema({ locale, service, url, settings }),
          webPageSchema({
            locale,
            url,
            name: service.title,
            description: service.short_description,
            updatedAt: service.updated_at,
          }),
          breadcrumbSchema([
            { name: dict.common.breadcrumbHome, url: absoluteUrl(href(locale, "home")) },
            { name: dict.nav.services, url: servicesUrl },
            { name: service.title, url },
          ]),
        )}
      />

      <PageHeader
        eyebrow={dict.nav.services}
        title={service.title}
        subtitle={service.summary}
        breadcrumb={{
          items: [
            { label: dict.common.breadcrumbHome, href: href(locale, "home") },
            { label: dict.nav.services, href: href(locale, "services") },
            { label: service.title },
          ],
          label: dict.common.breadcrumbLabel,
        }}
      />

      <Container className="py-14 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-[1fr_16rem] lg:gap-16">
          <div className="max-w-3xl">
            <div className="grid gap-6 sm:grid-cols-2">
              <section className="rounded-2xl bg-ice-50/70 p-6">
                <h2 className="font-serif text-lg text-ink-900">{dict.services.whoForTitle}</h2>
                <ul className="mt-4 space-y-2.5 text-[0.95rem] leading-relaxed text-ink-600">
                  {service.who_for.map((item) => (
                    <li key={item} className="flex gap-2.5">
                      <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ice-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="rounded-2xl bg-sand-50 p-6">
                <h2 className="font-serif text-lg text-ink-900">{dict.services.processTitle}</h2>
                <ul className="mt-4 space-y-2.5 text-[0.95rem] leading-relaxed text-ink-600">
                  {service.process_items.map((item) => (
                    <li key={item} className="flex gap-2.5">
                      <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sand-300" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {isExamService ? (
              <section
                id="online-yks-lgs-koclugu"
                className="mt-12 scroll-mt-24 rounded-2xl border border-ink-200/70 bg-sand-50/80 p-7 sm:p-9"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ice-700">
                  {dict.services.examCoaching.eyebrow}
                </p>
                <h2 className="mt-2 font-serif text-2xl text-ink-900 sm:text-[1.7rem]">
                  {dict.services.examCoaching.title}
                </h2>
                <p className="mt-3 text-[1rem] leading-relaxed text-ink-600">
                  {dict.services.examCoaching.lead}
                </p>
                <div className="mt-7 grid gap-4 sm:grid-cols-2">
                  {dict.services.examCoaching.items.map((item) => (
                    <article
                      key={item.title}
                      className="rounded-xl border border-ink-200/60 bg-white p-5"
                    >
                      <h3 className="font-serif text-[1.05rem] text-ink-900">{item.title}</h3>
                      <p className="mt-2 text-[0.93rem] leading-relaxed text-ink-600">
                        {item.body}
                      </p>
                    </article>
                  ))}
                </div>
                <p className="mt-6 text-[0.95rem] leading-relaxed text-ink-600">
                  {dict.services.examCoaching.note}
                </p>
              </section>
            ) : null}

            {isAbroadService ? (
              <section
                id="esnek-saat-ve-tanisma-gorusmesi"
                className="mt-12 scroll-mt-24 rounded-2xl border border-ice-200/80 bg-ice-50/70 p-7 sm:p-9"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ice-700">
                  {dict.services.abroadSupport.eyebrow}
                </p>
                <h2 className="mt-2 font-serif text-2xl text-ink-900 sm:text-[1.7rem]">
                  {dict.services.abroadSupport.title}
                </h2>
                <p className="mt-3 text-[1rem] leading-relaxed text-ink-600">
                  {dict.services.abroadSupport.lead}
                </p>

                <div className="mt-7 grid gap-4 sm:grid-cols-2">
                  <article className="flex flex-col rounded-xl border border-ink-200/60 bg-white p-5">
                    <h3 className="font-serif text-[1.05rem] text-ink-900">
                      {dict.services.abroadSupport.timezoneTitle}
                    </h3>
                    <p className="mt-2 flex-1 text-[0.93rem] leading-relaxed text-ink-600">
                      {dict.services.abroadSupport.timezoneBody}
                    </p>
                    <div className="mt-5">
                      {isExternalCalendar ? (
                        <a
                          href={calendarHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonClasses("primary", "sm")}
                        >
                          {dict.services.abroadSupport.calendarCta}
                        </a>
                      ) : (
                        <ButtonLink href={calendarHref} size="sm">
                          {dict.services.abroadSupport.calendarCta}
                        </ButtonLink>
                      )}
                    </div>
                  </article>

                  <article className="flex flex-col rounded-xl border border-ink-200/60 bg-white p-5">
                    <h3 className="font-serif text-[1.05rem] text-ink-900">
                      {dict.services.abroadSupport.freeIntroTitle}
                    </h3>
                    <p className="mt-2 flex-1 text-[0.93rem] leading-relaxed text-ink-600">
                      {dict.services.abroadSupport.freeIntroBody}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <ButtonLink href={href(locale, "contact")} variant="secondary" size="sm">
                        {dict.services.abroadSupport.freeIntroPrimaryCta}
                      </ButtonLink>
                    </div>
                  </article>
                </div>
              </section>
            ) : null}

            <div className="mt-12">
              <Prose content={service.body} />
            </div>
          </div>

          {toc.length >= 3 ? (
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <TableOfContents items={toc} title={dict.blog.tocTitle} />
            </aside>
          ) : null}
        </div>
      </Container>

      {relatedPosts.length ? (
        <Container className="pb-4">
          <h2 className="font-serif text-2xl text-ink-900">{dict.services.relatedPostsTitle}</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {relatedPosts.map((post) => (
              <BlogCard
                key={post.id}
                title={post.title}
                excerpt={post.excerpt}
                href={href(locale, "blog", post.slug)}
                date={formatDate(post.published_at, locale)}
                readingTime={interpolate(dict.blog.readingTime, {
                  minutes: readingMinutes(post.content),
                })}
                categoryName={post.category?.name}
                coverImageUrl={post.cover_image_url}
                coverImageAlt={post.cover_image_alt}
              />
            ))}
          </div>
        </Container>
      ) : null}

      {otherServices.length ? (
        <Container className="pt-14">
          <h2 className="font-serif text-2xl text-ink-900">{dict.services.otherServicesTitle}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {otherServices.map((item) => (
              <li key={item.id}>
                <Link
                  href={href(locale, "services", item.slug)}
                  className="block rounded-2xl border border-ink-200/70 bg-white px-5 py-4 text-[0.98rem] text-ink-800 transition-colors hover:border-ice-300 hover:text-ice-800"
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      ) : null}

      <CtaSection
        title={isAbroadService ? dict.services.abroadSupport.freeIntroTitle : dict.services.ctaTitle}
        body={isAbroadService ? dict.services.abroadSupport.freeIntroBody : dict.services.ctaBody}
        ctaLabel={
          isAbroadService
            ? dict.services.abroadSupport.freeIntroSecondaryCta
            : dict.services.ctaLabel
        }
        ctaHref={
          isAbroadService
            ? `${href(locale, "appointment")}#saat-dilimi-takvimi`
            : href(locale, "appointment")
        }
        secondaryLabel={isAbroadService ? dict.nav.contact : dict.nav.services}
        secondaryHref={isAbroadService ? href(locale, "contact") : href(locale, "services")}
      />
    </>
  );
}
