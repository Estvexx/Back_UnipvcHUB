import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type SubjectDocument = HydratedDocument<Subject>;

@Schema({
  collection: 'subjects',
  strict: 'throw',
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
})
export class Subject {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Course',
    required: true,
  })
  courseId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({
    required: true,
    min: 1,
    validate: {
      validator: Number.isInteger,
      message: 'O ano curricular deve ser um número inteiro.',
    },
  })
  curricularYear!: number;

  @Prop({ required: true, trim: true })
  semester!: string;

  @Prop({ required: true, trim: true })
  planYear!: string;

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const SubjectSchema = SchemaFactory.createForClass(Subject);
