import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { JWTPayload } from 'jose';
import { Types } from 'mongoose';
import { getClientRoles } from '../auth/client-roles';
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';
import type { CreateListingDto } from '../dto/marketplace/create-listing.dto';
import type {
  ListMarketplaceDto,
  UpdateListingDto,
} from '../dto/marketplace/marketplace.dto';
import type { ListingDocument } from '../models/listing.schema';
import { ListingsRepository } from '../repositories/listings.repository';
import { MarketplaceConversationsRepository } from '../repositories/marketplace-conversations.repository';
import { UsersRepository } from '../repositories/users.repository';
import { MarketplaceFilesService } from './marketplace-files.service';
import { toPublicListing } from './mappers/to-public-listing';
import type { UploadedNoteFile } from './note-files.service';
import { UsersService } from './users.service';

@Injectable()
export class ListingsService {
  private readonly audience: string;
  constructor(
    private readonly repository: ListingsRepository,
    private readonly conversations: MarketplaceConversationsRepository,
    private readonly users: UsersService,
    private readonly usersRepository: UsersRepository,
    private readonly files: MarketplaceFilesService,
    config: ConfigService,
  ) {
    this.audience = config.getOrThrow<string>('KEYCLOAK_AUDIENCE');
  }

  private async userId(payload: JWTPayload) {
    return (await this.users.getOwnProfile(payload))._id.toString();
  }

  private async displayName(id: string) {
    return (
      (await this.usersRepository.findUserDisplayNameById(id))?.username ??
      'Utilizador'
    );
  }

  private async listingResponse(listing: ListingDocument) {
    return toPublicListing(
      listing,
      await this.displayName(listing.ownerId.toString()),
    );
  }

  private async visibleListing(id: string, payload: JWTPayload) {
    const listing = await this.repository.findListingById(id);
    if (!listing || listing.status === 'removed')
      throw new NotFoundException('Publicação não encontrada.');
    if (listing.status === 'completed') {
      const userId = await this.userId(payload);
      if (
        listing.ownerId.toString() !== userId &&
        !(await this.conversations.hasListingConversation(id, userId))
      )
        throw new NotFoundException('Publicação não encontrada.');
    }
    return listing;
  }

  private async ensureCanManage(
    listing: ListingDocument,
    payload: JWTPayload,
    admin = false,
  ) {
    if (admin && getClientRoles(payload, this.audience).includes('admin'))
      return;
    if (listing.ownerId.toString() !== (await this.userId(payload)))
      throw new ForbiddenException(
        'Não tens permissão para realizar esta operação.',
      );
  }

  async createMarketplaceListing(
    payload: JWTPayload,
    dto: CreateListingDto,
    images: UploadedNoteFile[],
  ) {
    if (
      dto.kind === 'request' &&
      (images.length ||
        dto.condition !== undefined ||
        dto.priceCents !== undefined)
    )
      throw new BadRequestException(
        'Os pedidos não aceitam preço, estado ou fotografias.',
      );
    if (
      dto.kind === 'offer' &&
      dto.type !== 'sale' &&
      dto.priceCents !== undefined
    )
      throw new BadRequestException(
        'O preço só é permitido em ofertas de venda.',
      );
    if (
      dto.kind === 'offer' &&
      (!dto.condition ||
        (dto.type === 'sale' && !Number.isSafeInteger(dto.priceCents)))
    )
      throw new BadRequestException(
        'Indica o estado do bem e o preço de venda quando aplicável.',
      );
    const ownerId = await this.userId(payload);
    const keys =
      dto.kind === 'offer'
        ? await this.files.saveMarketplaceImages(images)
        : [];
    try {
      const listing = await this.repository.createListing({
        ...dto,
        ownerId: new Types.ObjectId(ownerId),
        images: keys,
        condition: dto.condition ?? null,
        priceCents: dto.priceCents ?? null,
      });
      return this.listingResponse(listing);
    } catch (error) {
      await this.files.deleteMarketplaceImages(keys);
      throw error;
    }
  }

  async listMarketplaceListings(
    query: ListMarketplaceDto,
    payload?: JWTPayload,
  ) {
    const filter: Record<string, unknown> = payload
      ? {
          ownerId: await this.userId(payload),
          status: { $in: ['active', 'completed'] },
        }
      : { status: 'active' };
    if (query.kind) filter.kind = query.kind;
    if (query.type) filter.type = query.type;
    if (query.category) filter.category = query.category;
    if (query.search) {
      const value = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: value, $options: 'i' } },
        { description: { $regex: value, $options: 'i' } },
      ];
    }
    const { data, total } = await this.repository.listListings(
      filter,
      query.page,
      query.limit,
    );
    return createPaginatedResponse(
      await Promise.all(data.map((item) => this.listingResponse(item))),
      total,
      query,
    );
  }

  async findMarketplaceListing(id: string, payload: JWTPayload) {
    return this.listingResponse(await this.visibleListing(id, payload));
  }

  async updateMarketplaceListing(
    id: string,
    payload: JWTPayload,
    dto: UpdateListingDto,
  ) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const listing = await this.visibleListing(id, payload);
    await this.ensureCanManage(listing, payload);
    if (listing.kind !== 'offer' && dto.condition !== undefined)
      throw new BadRequestException('Os pedidos não têm estado do bem.');
    if (
      (listing.kind !== 'offer' || listing.type !== 'sale') &&
      dto.priceCents !== undefined
    )
      throw new BadRequestException(
        'O preço só é permitido em ofertas de venda.',
      );
    const updated = await this.repository.updateActiveListing(id, { ...dto });
    if (!updated) throw new NotFoundException('Publicação não encontrada.');
    return this.listingResponse(updated);
  }

  async replaceMarketplaceImages(
    id: string,
    payload: JWTPayload,
    images: UploadedNoteFile[],
  ) {
    const listing = await this.visibleListing(id, payload);
    await this.ensureCanManage(listing, payload);
    if (listing.kind !== 'offer')
      throw new BadRequestException('Os pedidos não têm fotografias.');
    const keys = await this.files.saveMarketplaceImages(images);
    try {
      const updated = await this.repository.updateActiveListing(
        id,
        { images: keys },
        listing.images,
      );
      if (!updated)
        throw new ConflictException(
          'A publicação foi alterada. Tenta novamente.',
        );
      await this.files.deleteMarketplaceImages(listing.images);
      return this.listingResponse(updated);
    } catch (error) {
      await this.files.deleteMarketplaceImages(keys);
      throw error;
    }
  }

  async readMarketplaceImage(id: string, index: number, payload: JWTPayload) {
    const listing = await this.visibleListing(id, payload);
    const key = listing.images[index];
    if (!key) throw new NotFoundException('Fotografia não encontrada.');
    return this.files.readMarketplaceImage(key);
  }

  async closeMarketplaceListing(
    id: string,
    payload: JWTPayload,
    status: 'completed' | 'removed',
  ) {
    const listing = await this.repository.findListingById(id);
    if (listing?.status !== 'active')
      throw new NotFoundException('Publicação não encontrada.');
    await this.ensureCanManage(listing, payload, true);
    const updated = await this.repository.updateActiveListing(id, { status });
    if (!updated) throw new NotFoundException('Publicação não encontrada.');
  }
}
