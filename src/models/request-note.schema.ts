import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, type Types } from 'mongoose';

@Schema({
  collection: 'request_notes',
  strict: 'throw',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class RequestNote {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'NoteRequest',
    required: true,
  })
  requestId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Note', required: true })
  noteId!: Types.ObjectId;
}

export const RequestNoteSchema = SchemaFactory.createForClass(RequestNote);
RequestNoteSchema.index({ requestId: 1, noteId: 1 }, { unique: true });
RequestNoteSchema.index({ noteId: 1 });
