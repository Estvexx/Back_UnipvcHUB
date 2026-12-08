import { Module } from '@nestjs/common';
import { UploadThingService } from '../services/uploadthing.service';

@Module({
  providers: [UploadThingService],
  exports: [UploadThingService],
})
export class StorageModule {}
