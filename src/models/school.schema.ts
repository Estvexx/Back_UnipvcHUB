import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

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
  @Prop({ required: true, trim: true, unique: true })
  name!: string;

  @Prop({ required: true, trim: true, uppercase: true, unique: true })
  code!: string;

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const SchoolSchema = SchemaFactory.createForClass(School);
