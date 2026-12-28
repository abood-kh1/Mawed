import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateHallServiceDto {
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  name!: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 1000)
  description?: string | null;
  @ApiProperty({ example: '250.00' })
  @IsString()
  @Matches(/^(0|[1-9]\d{0,11})(\.\d{1,2})?$/, {
    message: 'price must be a non-negative decimal string with up to two decimal places',
  })
  price!: string;
  @ApiProperty({ enum: ['FIXED', 'PER_GUEST'] })
  @IsIn(['FIXED', 'PER_GUEST'])
  pricingType!: 'FIXED' | 'PER_GUEST';
}

export class EditHallServiceDto extends PartialType(CreateHallServiceDto, {
  skipNullProperties: false,
}) {
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isActive?: boolean;
}
