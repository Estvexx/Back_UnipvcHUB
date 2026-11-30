import type { ListingDocument } from '../../models/listing.schema';

export function toPublicListing(listing: ListingDocument, username: string) {
  return {
    id: listing._id,
    owner: { username },
    kind: listing.kind,
    type: listing.type,
    title: listing.title,
    description: listing.description,
    category: listing.category,
    condition: listing.condition,
    priceCents: listing.priceCents,
    images: listing.images.map(
      (_, i) => `/marketplace/listings/${listing._id.toString()}/images/${i}`,
    ),
    status: listing.status,
    created_at: listing.created_at,
    updated_at: listing.updated_at,
  };
}
