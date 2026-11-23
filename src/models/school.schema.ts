import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type SchoolDocument = HydratedDocument<School>;

@Schema({
  collection: 'schools',
  strict: 'throw',
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
})
export class School {
  @Prop({ required: true, trim: true, minlength: 1, maxlength: 100 })
  name!: string;

  @Prop({
    required: true,
    trim: true,
    uppercase: true,
    unique: true,
    minlength: 2,
    maxlength: 8,
    match: /^[A-Z]+$/,
  })
  code!: string;

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const SchoolSchema = SchemaFactory.createForClass(School);

SchoolSchema.index(
  { name: 1 },
  {
    name: 'school_name_unique_insensitive',
    unique: true,
    collation: { locale: 'pt', strength: 1 }, // strength 1 basicamente garante unicidade ignorando acentos e min e maisculos
  },
);
