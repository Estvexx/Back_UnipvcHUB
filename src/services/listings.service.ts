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
import type { UploadedFile } from '../common/files/uploaded-file';
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';
import { ensureNonEmptyUpdate } from '../common/validation/ensure-non-empty-update';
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
    images: UploadedFile[],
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
    const operation = `createMarketplaceListing:${ownerId}`;
    const stored =
      dto.kind === 'offer'
        ? await this.files.uploadMarketplaceImages(images, operation)
        : [];
    let listing: ListingDocument;
    try {
      listing = await this.repository.createListing({
        ...dto,
        ownerId: new Types.ObjectId(ownerId),
        images: stored,
        condition: dto.condition ?? null,
        priceCents: dto.priceCents ?? null,
      });
    } catch (error) {
      await this.files.discardMarketplaceImages(stored, operation);
      throw error;
    }
    return this.listingResponse(listing);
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
    ensureNonEmptyUpdate(dto);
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
    images: UploadedFile[],
  ) {
    const listing = await this.visibleListing(id, payload);
    await this.ensureCanManage(listing, payload);
    if (listing.kind !== 'offer')
      throw new BadRequestException('Os pedidos não têm fotografias.');
    if (listing.status !== 'active')
      throw new NotFoundException('Publicação não encontrada.');
    const operation = `replaceMarketplaceImages:${id}`;
    const stored = await this.files.uploadMarketplaceImages(images, operation);
    let updated: ListingDocument;
    try {
      const saved = await this.repository.updateActiveListing(
        id,
        { images: stored },
        listing.images,
      );
      if (!saved)
        throw new ConflictException(
          'A publicação foi alterada. Tenta novamente.',
        );
      updated = saved;
    } catch (error) {
      await this.files.discardMarketplaceImages(stored, operation);
      throw error;
    }
    // Já houve commit: uma falha desta limpeza nunca pode apagar as imagens novas.
    await this.files.deleteMarketplaceImages(listing.images, operation);
    return this.listingResponse(updated);
  }

  async readMarketplaceImage(
    id: string,
    index: number,
    payload: JWTPayload,
    signal?: AbortSignal,
  ) {
    const listing = await this.visibleListing(id, payload);
    const image = listing.images[index];
    if (!image) throw new NotFoundException('Fotografia não encontrada.');
    return {
      stream: await this.files.openMarketplaceImage(image, signal),
      mime: image.mimeType,
      size: image.size,
    };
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
