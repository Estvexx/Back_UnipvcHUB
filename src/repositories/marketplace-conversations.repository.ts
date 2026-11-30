import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import {
  type ClientSession,
  type Connection,
  type Model,
  Types,
} from 'mongoose';
import { MarketplaceConversation } from '../models/marketplace-conversation.schema';
import { MarketplaceMessage } from '../models/marketplace-message.schema';
import { ListingsRepository } from './listings.repository';

@Injectable()
export class MarketplaceConversationsRepository {
  constructor(
    private readonly listings: ListingsRepository,
    @InjectModel(MarketplaceConversation.name)
    private readonly conversations: Model<MarketplaceConversation>,
    @InjectModel(MarketplaceMessage.name)
    private readonly messages: Model<MarketplaceMessage>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private async withTransaction<T>(
    operation: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(() => operation(session));
    } finally {
      await session.endSession();
    }
  }

  async openConversation(listingId: string, userId: string) {
    return this.withTransaction(async (session) => {
      // A mesma sessão impede que o fecho e o contacto ocorram em simultâneo.
      const listing = await this.listings.lockActiveListing(listingId, session);
      if (!listing) return { reason: 'missing' as const };
      if (listing.ownerId.toString() === userId)
        return { reason: 'owner' as const };
      const conversation = await this.conversations
        .findOneAndUpdate(
          { listingId, participantId: userId },
          {
            $setOnInsert: {
              listingId,
              participantId: userId,
              ownerId: listing.ownerId,
            },
          },
          { upsert: true, new: true, session, runValidators: true },
        )
        .exec();
      return { conversation };
    });
  }

  findParticipantConversation(id: string, userId: string) {
    return this.conversations
      .findOne({
        _id: id,
        $or: [{ ownerId: userId }, { participantId: userId }],
      })
      .exec();
  }

  async hasListingConversation(listingId: string, userId: string) {
    return !!(await this.conversations.exists({
      listingId,
      $or: [{ ownerId: userId }, { participantId: userId }],
    }));
  }

  listUserConversations(userId: string, page: number, limit: number) {
    return this.conversations
      .find({ $or: [{ ownerId: userId }, { participantId: userId }] })
      .sort({ updated_at: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .exec();
  }

  countUserConversations(userId: string) {
    return this.conversations
      .countDocuments({ $or: [{ ownerId: userId }, { participantId: userId }] })
      .exec();
  }

  async listConversationMessages(
    conversationId: string,
    page: number,
    limit: number,
  ) {
    const filter = { conversationId };
    const [data, total] = await Promise.all([
      this.messages
        .find(filter)
        .sort({ created_at: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.messages.countDocuments(filter).exec(),
    ]);
    return { data, total };
  }

  async createConversationMessage(
    conversationId: string,
    senderId: string,
    text: string,
  ) {
    return this.withTransaction(async (session) => {
      const conversation = await this.conversations
        .findOneAndUpdate(
          {
            _id: conversationId,
            $or: [{ ownerId: senderId }, { participantId: senderId }],
          },
          { $set: { updated_at: new Date() } },
          { new: true, session, timestamps: false },
        )
        .exec();
      if (!conversation) return null;
      const [message] = await this.messages.create(
        [
          {
            conversationId: new Types.ObjectId(conversationId),
            senderId,
            text,
          },
        ],
        { session },
      );
      return message;
    });
  }
}
