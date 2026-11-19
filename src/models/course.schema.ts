import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type CourseDocument = HydratedDocument<Course>;
export const COURSE_DEGREES = [
  'CTeSP',
  'Licenciatura',
  'Mestrado',
  'Doutoramento',
] as const;

@Schema({
  collection: 'courses',
  strict: 'throw',
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
})
export class Course {
  @Prop({ required: true, trim: true, unique: true })
  name!: string;

  @Prop({ required: true, trim: true, unique: true })
  code!: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'School',
    required: true,
  })
  schoolId!: Types.ObjectId; // polo da UNI

  @Prop({ type: String, required: true, trim: true, enum: COURSE_DEGREES })
  degree!: (typeof COURSE_DEGREES)[number];

  @Prop({ required: true, trim: true })
  sourceUrl!: string; // aqui guardo o link responsável para o webscrapper

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const CourseSchema = SchemaFactory.createForClass(Course);
