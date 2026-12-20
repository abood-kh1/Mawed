import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const amount = /^(0|[1-9]\d{0,11})(\.\d{1,2})?$/;

export class CreateHallDto {
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  name!: string;
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  city!: string;
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 300)
  address!: string;
  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  capacity!: number;
  @ApiProperty({ example: '1500.00' })
  @IsString()
  @Matches(amount)
  @Matches(/[1-9]/, { message: 'Daily price must be positive' })
  dailyPrice!: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  description?: string | null;
  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, disallow_auth: true })
  imageUrl?: string | null;
}

export class EditHallDto extends PartialType(CreateHallDto, { skipNullProperties: false }) {
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

export class HallQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  search?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  city?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  minCapacity?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(amount)
  minPrice?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(amount)
  maxPrice?: string;
  @ApiPropertyOptional({ enum: ['dailyPrice', 'capacity'] })
  @IsIn(['dailyPrice', 'capacity'])
  sort: 'dailyPrice' | 'capacity' = 'dailyPrice';
  @ApiPropertyOptional({ enum: ['ASC', 'DESC'] })
  @IsIn(['ASC', 'DESC'])
  direction: 'ASC' | 'DESC' = 'ASC';
  @ApiPropertyOptional({ type: Number })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page = 1;
  @ApiPropertyOptional({ type: Number })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 6;
}
