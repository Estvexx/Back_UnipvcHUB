import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

export type MarketplaceConversationDocument =
  HydratedDocument<MarketplaceConversation>;

@Schema({
  collection: 'marketplace_conversations',
  strict: 'throw',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class MarketplaceConversation {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Listing', required: true })
  listingId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  ownerId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  participantId!: Types.ObjectId;

  created_at!: Date;
  updated_at!: Date;
}

export const MarketplaceConversationSchema = SchemaFactory.createForClass(
  MarketplaceConversation,
);

MarketplaceConversationSchema.index(
  { listingId: 1, participantId: 1 },
  { unique: true },
);

MarketplaceConversationSchema.index({ ownerId: 1, updated_at: -1, _id: -1 });
MarketplaceConversationSchema.index({
  participantId: 1,
  updated_at: -1,
  _id: -1,
});
