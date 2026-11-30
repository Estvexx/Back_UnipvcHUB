import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JWTPayload } from 'jose';
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';
import type { MarketplacePageDto } from '../dto/marketplace/marketplace.dto';
import { ListingsRepository } from '../repositories/listings.repository';
import { MarketplaceConversationsRepository } from '../repositories/marketplace-conversations.repository';
import { UsersRepository } from '../repositories/users.repository';
import { UsersService } from './users.service';

@Injectable()
export class MarketplaceConversationsService {
  constructor(
    private readonly conversations: MarketplaceConversationsRepository,
    private readonly listings: ListingsRepository,
    private readonly users: UsersService,
    private readonly usersRepository: UsersRepository,
  ) {}

  private async userId(payload: JWTPayload) {
    return (await this.users.getOwnProfile(payload))._id.toString();
  }

  async openMarketplaceConversation(listingId: string, payload: JWTPayload) {
    const result = await this.conversations.openConversation(
      listingId,
      await this.userId(payload),
    );
    if (result.reason === 'missing')
      throw new NotFoundException('Publicação não encontrada.');
    if (result.reason === 'owner')
      throw new BadRequestException('Não podes contactar-te a ti próprio.');
    if (!result.conversation)
      throw new NotFoundException('Conversa não encontrada.');
    return { id: result.conversation._id };
  }

  async findMarketplaceConversation(id: string, payload: JWTPayload) {
    const userId = await this.userId(payload);
    const conversation = await this.conversations.findParticipantConversation(
      id,
      userId,
    );
    if (!conversation) throw new NotFoundException('Conversa não encontrada.');
    const otherId =
      conversation.ownerId.toString() === userId
        ? conversation.participantId.toString()
        : conversation.ownerId.toString();
    const listing = await this.listings.findListingById(
      conversation.listingId.toString(),
    );
    const user = await this.usersRepository.findUserDisplayNameById(otherId);
    return {
      id: conversation._id,
      otherUsername: user?.username ?? 'Utilizador',
      listing:
        listing && listing.status !== 'removed'
          ? { id: listing._id, title: listing.title, status: listing.status }
          : null,
      updated_at: conversation.updated_at,
    };
  }

  async listMarketplaceConversations(
    payload: JWTPayload,
    query: MarketplacePageDto,
  ) {
    const userId = await this.userId(payload);
    const [items, total] = await Promise.all([
      this.conversations.listUserConversations(userId, query.page, query.limit),
      this.conversations.countUserConversations(userId),
    ]);
    const data = await Promise.all(
      items.map((item) =>
        this.findMarketplaceConversation(item._id.toString(), payload),
      ),
    );
    return createPaginatedResponse(data, total, query);
  }

  async listMarketplaceMessages(
    id: string,
    payload: JWTPayload,
    query: MarketplacePageDto,
  ) {
    await this.findMarketplaceConversation(id, payload);
    const { data, total } = await this.conversations.listConversationMessages(
      id,
      query.page,
      query.limit,
    );
    return createPaginatedResponse(
      data.map((m) => ({
        id: m._id,
        senderId: m.senderId,
        text: m.text,
        created_at: m.created_at,
      })),
      total,
      query,
    );
  }

  async sendMarketplaceMessage(id: string, payload: JWTPayload, text: string) {
    const userId = await this.userId(payload);
    if (typeof text !== 'string' || !text.trim() || text.trim().length > 500)
      throw new BadRequestException(
        'A mensagem deve ter entre 1 e 500 caracteres.',
      );
    const message = await this.conversations.createConversationMessage(
      id,
      userId,
      text.trim(),
    );
    if (!message) throw new NotFoundException('Conversa não encontrada.');
    return {
      id: message._id,
      conversationId: id,
      senderId: message.senderId,
      text: message.text,
      created_at: message.created_at,
    };
  }
}
