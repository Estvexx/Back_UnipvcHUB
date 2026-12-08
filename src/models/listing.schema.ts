import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

export type ListingDocument = HydratedDocument<Listing>;

@Schema({ _id: false })
export class MarketplaceImage {
  @Prop({ required: true })
  storageKey!: string;

  @Prop({ required: true })
  url!: string;

  @Prop({ required: true })
  originalName!: string;

  @Prop({ required: true, enum: ['image/jpeg', 'image/png', 'image/webp'] })
  mimeType!: string;

  @Prop({ required: true, min: 1 })
  size!: number;
}

const MarketplaceImageSchema = SchemaFactory.createForClass(MarketplaceImage);

export const MARKETPLACE_CATEGORIES = [
  'books',
  'electronics',
  'academic-material',
  'furniture',
  'other',
] as const;

export const MARKETPLACE_CONDITIONS = [
  'new',
  'like-new',
  'good',
  'fair',
  'needs-repair',
] as const;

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

  @Prop({ required: true, enum: MARKETPLACE_CATEGORIES })
  category!: string;

  @Prop({ required: true, enum: ['offer', 'request'] })
  kind!: 'offer' | 'request';

  @Prop({
    required: true,
    enum: ['sale', 'donation', 'loan'],
  })
  type!: 'sale' | 'donation' | 'loan';

  @Prop({
    type: Number,
    default: null,
    min: 1,
    validate: {
      validator: (value: number | null) =>
        value === null || Number.isSafeInteger(value),
      message: 'O preço deve ser um número inteiro de cêntimos ou null.',
    },
  })
  priceCents!: number | null;

  @Prop({ type: String, enum: MARKETPLACE_CONDITIONS, default: null })
  condition!: string | null;

  @Prop({ type: [MarketplaceImageSchema], default: [] })
  images!: MarketplaceImage[];

  @Prop({
    required: true,
    enum: ['active', 'completed', 'removed'],
    default: 'active',
  })
  status!: 'active' | 'completed' | 'removed';

  created_at!: Date;
  updated_at!: Date;
}

export const ListingSchema = SchemaFactory.createForClass(Listing);

ListingSchema.index({ status: 1, created_at: -1, _id: -1 });
ListingSchema.index({ ownerId: 1, status: 1, created_at: -1, _id: -1 });

ListingSchema.pre('validate', function () {
  if (this.kind === 'offer') {
    if (!this.condition)
      this.invalidate('condition', 'Indica o estado do bem.');
    if (this.images.length < 1 || this.images.length > 3)
      this.invalidate('images', 'Envia entre uma e três fotografias.');
    if (this.type === 'sale' && this.priceCents == null)
      this.invalidate('priceCents', 'Indica o preço de venda.');
  } else if (this.kind === 'request') {
    if (this.condition != null)
      this.invalidate('condition', 'Um pedido não tem estado do bem.');
    if (this.images.length)
      this.invalidate('images', 'Um pedido não tem fotografias.');
  }
  if (
    (this.kind !== 'offer' || this.type !== 'sale') &&
    this.priceCents != null
  )
    this.invalidate(
      'priceCents',
      'O preço só é permitido em ofertas de venda.',
    );
});
