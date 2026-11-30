import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

export type MarketplaceMessageDocument = HydratedDocument<MarketplaceMessage>;

@Schema({
  collection: 'marketplace_messages',
  strict: 'throw',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class MarketplaceMessage {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'MarketplaceConversation',
    required: true,
  })
  conversationId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  senderId!: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 500 })
  text!: string;

  created_at!: Date;
  updated_at!: Date;
}

export const MarketplaceMessageSchema =
  SchemaFactory.createForClass(MarketplaceMessage);

MarketplaceMessageSchema.index({ conversationId: 1, created_at: 1, _id: 1 });
