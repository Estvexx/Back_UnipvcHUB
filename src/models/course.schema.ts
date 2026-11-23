import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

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

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'School',
    required: true,
  })
  schoolId!: Types.ObjectId; // polo da UNI

  @Prop({ type: String, required: true, trim: true, enum: COURSE_DEGREES })
  degree!: (typeof COURSE_DEGREES)[number];

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const CourseSchema = SchemaFactory.createForClass(Course);
CourseSchema.index(
  { schoolId: 1, name: 1 },
  {
    name: 'course_school_name_unique',
    unique: true,
    collation: { locale: 'pt', strength: 1 },
  },
);
