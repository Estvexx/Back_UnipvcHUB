import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

export type RequestDocument = HydratedDocument<Request>;

@Schema({
  collection: 'requests',
  strict: 'throw',
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
})
export class Request {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Listing',
    required: true,
  })
  listingId!: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
  })
  requesterId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  meetingPlace!: string;

  @Prop({ type: Date, required: true })
  meetingDate!: Date;

  @Prop({
    required: true,
    enum: ['pending', 'accepted', 'rejected', 'cancelled', 'completed'],
    default: 'pending',
  })
  status!: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'completed';

  created_at!: Date;
  updated_at!: Date;
}

export const RequestSchema = SchemaFactory.createForClass(Request);
