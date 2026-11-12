import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Error as MongooseError, mongo } from 'mongoose';

@Catch(
  mongo.MongoServerError,
  MongooseError.ValidationError,
  MongooseError.CastError,
  MongooseError.StrictModeError,
)
export class MongoExceptionFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    if (
      exception instanceof mongo.MongoServerError &&
      exception.code === 11000
    ) {
      return super.catch(
        new ConflictException(
          'Já existe um registo com um dos valores únicos indicados.',
        ),
        host,
      );
    }

    if (
      exception instanceof MongooseError.ValidationError ||
      exception instanceof MongooseError.CastError ||
      exception instanceof MongooseError.StrictModeError
    ) {
      return super.catch(
        new BadRequestException('Dados inválidos para esta operação.'),
        host,
      );
    }

    super.catch(exception, host);
  }
}
