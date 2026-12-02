import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

export type SpaceDocument = HydratedDocument<Space>;
export const SPACE_TYPES = ['library', 'study_room', 'computer_room'] as const;
export const NOISE_LEVELS = ['low', 'medium', 'high'] as const;
export const WIFI_LEVELS = ['poor', 'medium', 'good', 'excellent'] as const;
export const SPACE_STATUSES = ['open', 'closed'] as const;
export const CONDITION_FIELDS = [
  'occupancy',
  'noise',
  'wifi',
  'status',
] as const;

@Schema({
  collection: 'spaces',
  strict: 'throw',
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
})
export class Space {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'School',
    required: true,
  })
  schoolId!: Types.ObjectId;

  @Prop({ trim: true })
  building?: string;

  @Prop({
    type: Number,
    validate: {
      validator: Number.isInteger,
      message: 'O piso deve ser um número inteiro.',
    },
  })
  floor?: number;

  @Prop({ trim: true })
  imagePath?: string;

  @Prop({
    required: true,
    enum: SPACE_TYPES,
  })
  type!: 'library' | 'study_room' | 'computer_room';

  @Prop({ min: 0, max: 100, validate: Number.isInteger })
  occupancy?: number;

  @Prop({
    type: String,
    enum: NOISE_LEVELS,
  })
  noise?: (typeof NOISE_LEVELS)[number];

  @Prop({
    type: String,
    enum: WIFI_LEVELS,
  })
  wifi?: (typeof WIFI_LEVELS)[number];

  @Prop({
    type: String,
    enum: SPACE_STATUSES,
  })
  status?: (typeof SPACE_STATUSES)[number];

  @Prop({
    type: { occupancy: Date, noise: Date, wifi: Date, status: Date },
    _id: false,
  })
  reportedAt?: Partial<Record<(typeof CONDITION_FIELDS)[number], Date>>;

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const SpaceSchema = SchemaFactory.createForClass(Space);
SpaceSchema.index(
  { schoolId: 1, building: 1, floor: 1, name: 1 },
  { unique: true, collation: { locale: 'pt', strength: 2 } },
);
