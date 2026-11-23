import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

export type SpaceDocument = HydratedDocument<Space>;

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
    enum: ['library', 'study_room', 'computer_room'],
  })
  type!: 'library' | 'study_room' | 'computer_room';

  @Prop({ required: true, min: 0, max: 100 })
  occupancy!: number;

  @Prop({
    required: true,
    enum: ['low', 'medium', 'high'],
  })
  noise!: 'low' | 'medium' | 'high';

  @Prop({
    required: true,
    enum: ['poor', 'medium', 'good', 'excellent'],
  })
  wifi!: 'poor' | 'medium' | 'good' | 'excellent';

  @Prop({
    required: true,
    enum: ['open', 'closed'],
  })
  status!: 'open' | 'closed';

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const SpaceSchema = SchemaFactory.createForClass(Space);
