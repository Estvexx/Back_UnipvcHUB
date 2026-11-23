import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

export type ListingDocument = HydratedDocument<Listing>;

@Schema({
  collection: 'listings',
  strict: 'throw',
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
})
export class Listing {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
  })
  ownerId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, trim: true })
  description!: string;

  @Prop({ required: true, trim: true })
  category!: string;

  @Prop({
    required: true,
    enum: ['sale', 'donation', 'loan'],
  })
  type!: 'sale' | 'donation' | 'loan';

  @Prop({
    type: Number,
    default: null,
    min: 0,
    validate: {
      validator: (value: number | null) =>
        value === null || Number.isSafeInteger(value),
      message: 'O preço deve ser um número inteiro de cêntimos ou null.',
    },
  })
  priceCents!: number | null;

  @Prop({ required: true, trim: true })
  condition!: string;

  @Prop({ type: [String], default: [] })
  images!: string[];

  @Prop({
    required: true,
    enum: ['active', 'reserved', 'completed', 'removed'],
    default: 'active',
  })
  status!: 'active' | 'reserved' | 'completed' | 'removed';

  created_at!: Date;
  updated_at!: Date;
}

export const ListingSchema = SchemaFactory.createForClass(Listing);
