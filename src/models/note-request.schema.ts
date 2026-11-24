import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  Schema as MongooseSchema,
  type HydratedDocument,
  type Types,
} from 'mongoose';

export type NoteRequestDocument = HydratedDocument<NoteRequest>;

@Schema({
  collection: 'note_requests',
  strict: 'throw',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class NoteRequest {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  authorId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Subject', required: true })
  subjectId!: Types.ObjectId;

  @Prop({ required: true, trim: true, minlength: 7, maxlength: 100 })
  title!: string;

  @Prop({ required: true, trim: true, minlength: 1, maxlength: 1000 })
  description!: string;

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const NoteRequestSchema = SchemaFactory.createForClass(NoteRequest);
NoteRequestSchema.index({ subjectId: 1, active: 1, created_at: -1 });
NoteRequestSchema.index({ authorId: 1, active: 1, created_at: -1 });
