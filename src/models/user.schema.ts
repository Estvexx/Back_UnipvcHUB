import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  type HydratedDocument,
  Schema as MongooseSchema,
  type Types,
} from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({
  collection: 'users',
  strict: 'throw',
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
})
export class User {
  @Prop({ required: true, trim: true, unique: true })
  keycloakId!: string;

  @Prop({ required: true, trim: true })
  username!: string;

  @Prop({ required: true, trim: true })
  email!: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Course',
  })
  courseId?: Types.ObjectId;

  @Prop({
    min: 1,
    max: 6,
    validate: {
      validator: Number.isInteger,
      message: 'O ano curricular deve ser um número inteiro.',
    },
  })
  academicYear?: number;

  @Prop({ type: Boolean })
  isErasmus?: boolean;

  @Prop({
    required: true,
    enum: ['pending', 'active', 'alumni'],
    default: 'pending',
  })
  //pending - situação académica por verificar
  //active - validado como estudante
  //alumni - aluno que já terminou e agora só tem acesso a algumas coisas
  academicStatus!: 'pending' | 'active' | 'alumni';

  created_at!: Date;
  updated_at!: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
