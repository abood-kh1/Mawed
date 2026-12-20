import {
  Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { LoginLimitGuard } from './login-limit.guard';
import { User } from '../../database/entities';
import { AuthGuard, CurrentUser, Roles, RolesGuard } from './auth.guard';
import { AuthService, userView } from './auth.service';
import {
  ListUsersDto, LoginDto, ProfileDto, RegisterDto, SessionDto, StatusDto, UserDto, UsersPageDto,
} from './dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @Header('Cache-Control', 'no-store')
  @ApiCreatedResponse({ type: UserDto })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('login')
  @UseGuards(LoginLimitGuard)
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: SessionDto })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: UserDto })
  me(@CurrentUser() user: User) {
    return userView(user);
  }
}

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly auth: AuthService) {}

  @Patch('me')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: UserDto })
  updateProfile(@CurrentUser() user: User, @Body() dto: ProfileDto) {
    return this.auth.profile(user.id, dto);
  }

  @Get()
  @Roles('ADMIN')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: UsersPageDto })
  list(@Query() dto: ListUsersDto) {
    return this.auth.list(dto);
  }

  @Get(':id')
  @Roles('ADMIN')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: UserDto })
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.auth.detail(id);
  }

  @Patch(':id/status')
  @Roles('ADMIN')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: UserDto })
  status(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: StatusDto) {
    return this.auth.status(id, dto.isActive);
  }
}
