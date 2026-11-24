import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Course, CourseSchema } from './course.schema';
import { Listing, ListingSchema } from './listing.schema';
import { Note, NoteSchema } from './note.schema';
import { NoteRequest, NoteRequestSchema } from './note-request.schema';
import { RequestNote, RequestNoteSchema } from './request-note.schema';
import { Request, RequestSchema } from './request.schema';
import { School, SchoolSchema } from './school.schema';
import { Space, SpaceSchema } from './space.schema';
import { Subject, SubjectSchema } from './subject.schema';
import { User, UserSchema } from './user.schema';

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
      { name: NoteRequest.name, schema: NoteRequestSchema },
      { name: RequestNote.name, schema: RequestNoteSchema },
    ]),
  ],
  exports: [MongooseModule],
})
export class ModelsModule {}
