import Image from "next/image";
import { Container } from "@/components/ui/Container";
import { Prose } from "@/components/ui/Prose";
import { PageHeader } from "./PageHeader";
import { TableOfContents } from "./TableOfContents";
import { extractToc } from "@/lib/markdown";
import type { Crumb } from "./Breadcrumb";
import type { Page } from "@/lib/data/types";

interface ContentPageProps {
  page: Page;
  breadcrumb: { items: Crumb[]; label: string };
  tocTitle?: string;
  lastUpdatedLabel?: string;
  lastUpdatedValue?: string;
  sideImage?: { src: string; alt: string };
  children?: React.ReactNode;
}

/** Markdown gövdesi olan sabit sayfalar için ortak düzen. */
export function ContentPage({
  page,
  breadcrumb,
  tocTitle,
  lastUpdatedLabel,
  lastUpdatedValue,
  sideImage,
  children,
}: ContentPageProps) {
  const toc = tocTitle && page.body ? extractToc(page.body) : [];
  const hasToc = toc.length >= 3 && Boolean(tocTitle);
  const hasSidebar = hasToc || Boolean(sideImage);

  return (
    <>
      <PageHeader
        eyebrow={page.eyebrow}
        title={page.title}
        subtitle={page.subtitle}
        breadcrumb={breadcrumb}
      />
      <Container className="py-14 sm:py-16">
        <div
          className={
            hasSidebar
              ? "grid gap-12 lg:grid-cols-[1fr_16rem] lg:gap-16"
              : "mx-auto max-w-3xl"
          }
        >
          <div className={hasSidebar ? "max-w-3xl" : undefined}>
            {lastUpdatedLabel && lastUpdatedValue ? (
              <p className="mb-8 text-sm text-ink-500">
                {lastUpdatedLabel}: {lastUpdatedValue}
              </p>
            ) : null}
            {page.body ? <Prose content={page.body} /> : null}
            {children}
          </div>
          {hasSidebar ? (
            <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
              {sideImage ? (
                <div className="relative aspect-[4/3] w-full max-w-xs overflow-hidden rounded-2xl border border-ink-200/70 bg-ice-50 lg:max-w-none">
                  <Image
                    src={sideImage.src}
                    alt={sideImage.alt}
                    fill
                    quality={95}
                    sizes="(min-width: 1024px) 640px, 100vw"
                    className="object-cover"
                  />
                </div>
              ) : null}
              {hasToc && tocTitle ? <TableOfContents items={toc} title={tocTitle} /> : null}
            </aside>
          ) : null}
        </div>
      </Container>
    </>
  );
}
