import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

export type NoteDocument = HydratedDocument<Note>;

@Schema({ _id: false })
export class NoteAttachment {
  @Prop({ type: MongooseSchema.Types.ObjectId, required: true })
  id!: Types.ObjectId;

  @Prop({ required: true })
  originalName!: string;

  @Prop({
    required: true,
    enum: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  })
  mimeType!: string;

  @Prop({ required: true, min: 1 })
  size!: number;

  @Prop({ required: true })
  storageKey!: string;

  @Prop({ required: true })
  url!: string;
}

export const NoteAttachmentSchema =
  SchemaFactory.createForClass(NoteAttachment);

@Schema({
  collection: 'notes',
  strict: 'throw',
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
})
export class Note {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
  })
  authorId!: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Subject',
    required: true,
  })
  subjectId!: Types.ObjectId;

  @Prop({ required: true, trim: true, minlength: 7, maxlength: 100 })
  title!: string;

  @Prop({ required: true, trim: true, minlength: 1, maxlength: 1000 })
  description!: string;

  @Prop({ type: [NoteAttachmentSchema], required: true, default: [] })
  attachments!: NoteAttachment[];

  @Prop({
    required: true,
    enum: ['published', 'unavailable'],
    default: 'published',
  })
  status!: 'published' | 'unavailable';

  created_at!: Date;
  updated_at!: Date;
}

export const NoteSchema = SchemaFactory.createForClass(Note);
NoteSchema.index({ subjectId: 1, status: 1, created_at: -1 });
NoteSchema.index({ authorId: 1, status: 1, created_at: -1 });
