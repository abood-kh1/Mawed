import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateIf,
} from 'class-validator';
import type { User } from '../../database/entities';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;
const email = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value;
const namePattern = /^[^\p{Cc}]+$/u;
const phonePattern = /^(?=.*\p{Nd})\+?[\p{Nd} ()-]+$/u;

export class EmailDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @Transform(email) @IsEmail() @MaxLength(254) email!: string;
}

export class LoginDto extends EmailDto {
  @ApiProperty({ format: 'password', writeOnly: true, minLength: 1, maxLength: 128 })
  @IsString() @Length(1, 128) password!: string;
}

export class RegisterDto extends EmailDto {
  @ApiPropertyOptional({ maxLength: 30 })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(30)
  @Matches(phonePattern, { message: 'Enter a valid phone number' })
  phone?: string;

  @ApiProperty({ minLength: 2, maxLength: 150 })
  @Transform(trim) @IsString() @Length(2, 150) @Matches(namePattern) fullName!: string;

  @ApiProperty({ format: 'password', writeOnly: true, minLength: 12, maxLength: 128 })
  @IsString() @Length(12, 128) @Matches(/\S/, { message: 'Password cannot be blank' })
  password!: string;

  @ApiProperty({ enum: ['CUSTOMER', 'OWNER'] })
  @IsIn(['CUSTOMER', 'OWNER']) role!: 'CUSTOMER' | 'OWNER';
}

export class ProfileDto {
  @ApiPropertyOptional({ minLength: 2, maxLength: 150 })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(trim) @IsString() @Length(2, 150) @Matches(namePattern) fullName?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 30, description: 'Send null to clear' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(30)
  @Matches(phonePattern, { message: 'Enter a valid phone number' })
  phone?: string | null;
}

export class StatusDto {
  @ApiProperty()
  @IsBoolean() isActive!: boolean;
}

export class ListUsersDto {
  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional() @Transform(trim) @IsString() @Length(1,150) @Matches(namePattern)
  search?: string;

  @ApiPropertyOptional({ enum: ['OWNER','ADMIN','CUSTOMER'] })
  @IsOptional() @IsIn(['OWNER','ADMIN','CUSTOMER']) role?: User['role'];

  @ApiPropertyOptional({ enum: ['active','inactive'] })
  @IsOptional() @IsIn(['active','inactive']) status?: 'active' | 'inactive';

  @ApiPropertyOptional({ enum: ['createdAt','fullName','email'] })
  @IsIn(['createdAt','fullName','email']) sort: 'createdAt'|'fullName'|'email' = 'createdAt';

  @ApiPropertyOptional({ enum: ['ASC','DESC'] })
  @IsIn(['ASC','DESC']) direction: 'ASC'|'DESC' = 'DESC';

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 100000 })
  @Type(() => Number) @IsInt() @Min(1) @Max(100000) page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
}

export class UserDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ format: 'email' }) email!: string;
  @ApiProperty({ type: String, nullable: true }) phone!: string | null;
  @ApiProperty({ enum: ['CUSTOMER', 'OWNER', 'ADMIN'] }) role!: User['role'];
  @ApiProperty() isActive!: boolean;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}

export class SessionDto {
  @ApiProperty() accessToken!: string;
  @ApiProperty() tokenType!: string;
  @ApiProperty() expiresIn!: number;
  @ApiProperty() user!: UserDto;
}

export class UsersPageDto {
  @ApiProperty({ type: [UserDto] }) items!: UserDto[];
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() total!: number;
  @ApiProperty() totalPages!: number;
}

export class GoogleDto {
  @IsString() @Length(1, 8192) credential!: string;
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['CUSTOMER','OWNER']) role?: 'CUSTOMER' | 'OWNER';
}

export class ResetDto {
  @IsString() @Matches(/^[A-Za-z0-9_-]{43}$/) token!: string;
  @IsString() @Length(12,128) @Matches(/\S/) password!: string;
}
