import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Booking } from '../../database/entities';

export class BookingInput {
  @ApiProperty() @IsUUID() hallId!: string;
  @ApiProperty({ example: '2030-06-15' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  bookingDate!: string;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) guestCount!: number;
  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  serviceIds: string[] = [];
}
const statuses = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED'];
export class BookingQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 160)
  search?: string;
  @ApiPropertyOptional({ enum: statuses }) @IsOptional() @IsIn(statuses) status?: Booking['status'];
  @ApiPropertyOptional() @IsIn(['createdAt', 'bookingDate', 'totalPrice']) sort:
    'createdAt' | 'bookingDate' | 'totalPrice' = 'createdAt';
  @ApiPropertyOptional() @IsIn(['ASC', 'DESC']) direction: 'ASC' | 'DESC' = 'DESC';
  @ApiPropertyOptional({ type: Number }) @Type(() => Number) @IsInt() @Min(1) @Max(100000) page = 1;
  @ApiPropertyOptional({ type: Number }) @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 6;
}
