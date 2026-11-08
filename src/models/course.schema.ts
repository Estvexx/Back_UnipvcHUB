import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

export type CourseDocument = HydratedDocument<Course>;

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

  @Prop({ required: true, trim: true })
  degree!: string;

  @Prop({ required: true, trim: true })
  sourceUrl!: string; // aqui guardo o link responsável para o webscrapper

  @Prop({ required: true, default: true })
  active!: boolean;

  created_at!: Date;
  updated_at!: Date;
}

export const CourseSchema = SchemaFactory.createForClass(Course);
