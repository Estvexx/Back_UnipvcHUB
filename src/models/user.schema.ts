import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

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

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Course',
    required: true,
  })
  courseId!: Types.ObjectId;

  @Prop({
    required: true,
    min: 1,
    validate: {
      validator: Number.isInteger,
      message: 'O ano curricular deve ser um número inteiro.',
    },
  })
  academicYear!: number;

  @Prop({
    required: true,
    enum: ['pending', 'active', 'alumni'],
    default: 'pending',
  })
  //pending - situação académica por verificar
  //active - validado como estudante
  //former_student - aluno que já terminou e agora só tem acesso a algumas coisas
  academicStatus!: 'pending' | 'active' | 'former_student';

  created_at!: Date;
  updated_at!: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
