import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model } from 'mongoose';
import { Listing, type MarketplaceImage } from '../models/listing.schema';

@Injectable()
export class ListingsRepository {
  constructor(
    @InjectModel(Listing.name) private readonly listings: Model<Listing>,
  ) {}

  createListing(data: Partial<Listing>) {
    return this.listings.create(data);
  }

  findListingById(id: string) {
    return this.listings.findById(id).exec();
  }

  async listListings(
    filter: Record<string, unknown>,
    page: number,
    limit: number,
  ) {
    const [data, total] = await Promise.all([
      this.listings
        .find(filter)
        .sort({ created_at: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.listings.countDocuments(filter).exec(),
    ]);
    return { data, total };
  }

  updateActiveListing(
    id: string,
    update: Record<string, unknown>,
    previousImages?: MarketplaceImage[],
  ) {
    return this.listings
      .findOneAndUpdate(
        {
          _id: id,
          status: 'active',
          ...(previousImages ? { images: previousImages } : {}),
        },
        { $set: update },
        { new: true, runValidators: true },
      )
      .exec();
  }

  lockActiveListing(id: string, session: ClientSession) {
    return this.listings
      .findOneAndUpdate(
        { _id: id, status: 'active' },
        { $set: { updated_at: new Date() } },
        { new: true, session, timestamps: false },
      )
      .exec();
  }
}
