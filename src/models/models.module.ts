import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Course, CourseSchema } from './course.schema';
import { School, SchoolSchema } from './school.schema';
import { Subject, SubjectSchema } from './subject.schema';
import { User, UserSchema } from './user.schema';
import { Space, SpaceSchema } from './space.schema';
import { Listing, ListingSchema } from './listing.schema';
import { Request, RequestSchema } from './request.schema';
import { Note, NoteSchema } from './note.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Course.name, schema: CourseSchema },
      { name: School.name, schema: SchoolSchema },
      { name: Subject.name, schema: SubjectSchema },
      { name: User.name, schema: UserSchema },
      { name: Space.name, schema: SpaceSchema },
      { name: Listing.name, schema: ListingSchema },
      { name: Request.name, schema: RequestSchema },
      { name: Note.name, schema: NoteSchema },
    ]),
  ],
  exports: [MongooseModule],
})
export class ModelsModule {}
