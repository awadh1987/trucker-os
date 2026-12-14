import type { Metadata } from 'next';
import { SlugEntityView } from '@/components/SlugEntityView';
import {
  buildEntityJsonLd,
  buildEntityMetadata,
  listFeaturedDirectorySlugs,
  resolvePublicSlug,
} from '@/lib/slugRegistry';

export const dynamic = 'force-dynamic';

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const resolved = resolvePublicSlug(slug);
  return buildEntityMetadata(resolved, slug, 'overview');
}

export default async function DynamicSlugPage({ params }: PageProps) {
  const { slug } = await params;
  const resolved = resolvePublicSlug(slug);
  const directory = listFeaturedDirectorySlugs();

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
        section="overview"
        directory={directory}
      />
    </>
  );
}
