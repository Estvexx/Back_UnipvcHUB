import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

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

  @Prop({ required: true, trim: true, minlength: 1, maxlength: 100 })
  name!: string;

  @Prop({
    required: true,
    min: 1,
    max: 6,
    validate: {
      validator: Number.isInteger,
      message: 'O ano curricular deve ser um número inteiro.',
    },
  })
  curricularYear!: number;

  @Prop({ required: true, type: Number, enum: [1, 2] })
  semester!: number;

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const SubjectSchema = SchemaFactory.createForClass(Subject);
SubjectSchema.index(
  { courseId: 1, name: 1 },
  {
    name: 'subject_course_name_unique',
    unique: true,
    collation: { locale: 'pt', strength: 1 },
  },
);
