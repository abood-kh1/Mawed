import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  NestInterceptor,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import sharp from 'sharp';

// Keep the same DTO validation for JSON requests and the hall field of a photo upload.
class HallFields implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<Request>();
    if (request.is('multipart/form-data')) {
      const fields = request.body?.hall;
      if (typeof fields !== 'string') throw new BadRequestException('Missing hall details');
      try {
        request.body = JSON.parse(fields);
      } catch {
        throw new BadRequestException('Invalid hall details');
      }
      if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
        throw new BadRequestException('Invalid hall details');
      }
    }
    return next.handle();
  }
}

export const HallUpload = () =>
  UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1, fieldSize: 65536 },
    }),
    HallFields,
  );

export interface Photo {
  buffer: Buffer;
  mimetype: string;
}

export async function hallPhoto(photo: Photo) {
  try {
    const image = sharp(photo.buffer, { limitInputPixels: 36_000_000 });
    const { format, pages } = await image.metadata();
    if (
      !['jpeg', 'png', 'webp'].includes(format) ||
      photo.mimetype !== 'image/' + format ||
      (pages ?? 1) > 1
    ) {
      throw new Error();
    }
    const data = await image
      .autoOrient()
      .resize(1200, 900, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    return 'data:image/webp;base64,' + data.toString('base64');
  } catch {
    throw new BadRequestException('Choose a valid JPG, PNG or WebP photo.');
  }
}
