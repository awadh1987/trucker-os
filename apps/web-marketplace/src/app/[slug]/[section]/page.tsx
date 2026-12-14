import type { Metadata } from 'next';
import { SlugEntityView } from '@/components/SlugEntityView';
import {
  buildEntityJsonLd,
  buildEntityMetadata,
  isValidSlugSection,
  listFeaturedDirectorySlugs,
  resolvePublicSlug,
} from '@/lib/slugRegistry';

export const dynamic = 'force-dynamic';

type NestedPageProps = {
  params: Promise<{ slug: string; section: string }>;
};

export async function generateMetadata({ params }: NestedPageProps): Promise<Metadata> {
  const { slug, section } = await params;
  const resolved = resolvePublicSlug(slug);
  const normalizedSection = isValidSlugSection(section) ? section : 'overview';
  return buildEntityMetadata(resolved, slug, normalizedSection);
}

export default async function DynamicSlugSectionPage({ params }: NestedPageProps) {
  const { slug, section } = await params;
  const resolved = resolvePublicSlug(slug);
  const directory = listFeaturedDirectorySlugs();
  const valid = isValidSlugSection(section);

  return (
    <>
      {resolved && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(buildEntityJsonLd(resolved)) }}
        />
      )}
      <SlugEntityView
        resolved={resolved}
        rawSlug={slug}
        section={valid ? section : 'overview'}
        invalidSection={valid ? undefined : section}
        directory={directory}
      />
    </>
  );
}
