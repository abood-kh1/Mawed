import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class MonthQuery {
  @ApiPropertyOptional({
    example: '2027-01',
    description: 'Defaults to the current month in Asia/Gaza',
  })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month must be YYYY-MM' })
  month?: string;
}

export class BlockDatesDto {
  @ApiProperty({ type: [String], example: ['2027-01-10', '2027-01-11'] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(62)
  @ArrayUnique()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { each: true, message: 'each date must be YYYY-MM-DD' })
  dates!: string[];
  @ApiPropertyOptional({ type: String, nullable: true, example: 'Maintenance' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 300)
  reason?: string | null;
}

export class UnblockDatesDto {
  @ApiProperty({ type: [String], example: ['2027-01-10'] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(62)
  @ArrayUnique()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { each: true, message: 'each date must be YYYY-MM-DD' })
  dates!: string[];
}
