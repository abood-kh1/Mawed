import {
  BadRequestException, Body, ConflictException, Controller, Get, Header, HttpCode,
  Injectable, Logger, Post, ServiceUnavailableException, UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { isEmail } from 'class-validator';
import { OAuth2Client } from 'google-auth-library';
import { createHash, randomBytes } from 'node:crypto';
import { IsNull, MoreThan, QueryFailedError, Repository } from 'typeorm';
import { User } from '../../database/entities';
import { AuthGuard, CurrentUser } from './auth.guard';
import { AuthService } from './auth.service';
import { EmailDto, GoogleDto, ResetDto } from './dto';
import { LoginLimitGuard } from './login-limit.guard';
import { PasswordService } from './passwords';

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AccessService {
  private google = new OAuth2Client();
  private logger = new Logger(AccessService.name);

  constructor(
    private config: ConfigService,
    @InjectRepository(User) private users: Repository<User>,
    private passwords: PasswordService,
    private auth: AuthService,
  ) {}

  get clientId() {
    return this.config.get<string>('GOOGLE_CLIENT_ID')?.trim() || null;
  }

  async googleLogin(input: GoogleDto, current?: User) {
    const audience = this.clientId;
    if (!audience) throw new ServiceUnavailableException();
    const ticket = await this.google.verifyIdToken({ idToken: input.credential, audience })
      .catch(() => { throw new UnauthorizedException(); });
    const profile = ticket.getPayload();
    const email = profile?.email?.trim().toLowerCase();
    if (!profile?.sub || profile.email_verified !== true || !email || !isEmail(email)
        || (!email.endsWith('@gmail.com') && !profile.hd)) throw new UnauthorizedException();

    // An email match alone never grants access to a password account.
    const linked = await this.users.findOneBy({ googleSub: profile.sub });
    if (linked) {
      if (linked.email !== email || (current && current.id !== linked.id)) throw new UnauthorizedException();
      return this.auth.issueSession(linked);
    }
    try {
      if (current) {
        if (current.email !== email) throw new BadRequestException('Use the same email as your Mawed account');
        const result = await this.users.update(
          { id: current.id, isActive: true, tokenVersion: current.tokenVersion, googleSub: IsNull() },
          { googleSub: profile.sub },
        );
        if (!result.affected) throw new ConflictException();
        return this.auth.issueSession(current);
      }
      if (await this.users.existsBy({ email })) throw new ConflictException('Sign in first to link Google');
      if (!input.role) throw new BadRequestException('Select an account type to register');
      const name = profile.name?.trim() || '';
      const user = await this.users.save(this.users.create({
        email, googleSub: profile.sub, role: input.role,
        fullName: name.length >= 2 && name.length <= 150 ? name : email.split('@')[0].padEnd(2, '.'),
        passwordHash: await this.passwords.hash(randomBytes(32).toString('hex')),
      }));
      return this.auth.issueSession(user);
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError.code === '23505') throw new ConflictException();
      throw error;
    }
  }

  requestReset(email: string) {
    const origin = this.config.get<string>('FRONTEND_URL')?.trim();
    const key = this.config.get<string>('RESEND_API_KEY')?.trim();
    const from = this.config.get<string>('RESEND_FROM')?.trim();
    if (!origin || !URL.canParse(origin) || new URL(origin).origin !== origin ||
        !/^https:\/\//.test(origin) && !/^http:\/\/localhost(:\d+)?$/.test(origin) ||
        !key || !from) throw new ServiceUnavailableException();
    // Keep the response independent of account existence and provider latency.
    void this.sendReset(email, origin, key, from).catch(() => this.logger.warn('Recovery email failed'));
    return { accepted: true };
  }

  private async sendReset(email: string, origin: string, key: string, from: string) {
    const token = randomBytes(32).toString('base64url');
    const result = await this.users.createQueryBuilder().update(User)
      .set({ resetHash: digest(token), resetUntil: () => "NOW() + INTERVAL '15 minutes'" })
      .where('email = :email AND is_active AND (reset_until IS NULL OR reset_until < NOW() + INTERVAL \'14 minutes\')', { email })
      .execute();
    if (!result.affected) return;
    const link = origin + '/reset-password#' + token;
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from, to: [email], subject: 'موعد | Reset your password',
        text: 'لتغيير كلمة مرور موعد، افتح الرابط خلال 15 دقيقة. تجاهل الرسالة إن لم تطلبها.\n\n' +
          'Reset your Mawed password within 15 minutes. Ignore this email if you did not request it.\n\n' + link,
      }),
    });
    if (!response.ok) throw new Error();
  }

  async reset({ token, password }: ResetDto) {
    const resetHash = digest(token);
    const invalid = new BadRequestException('Invalid or expired link');
    if (!await this.users.existsBy({ resetHash, isActive: true, resetUntil: MoreThan(new Date()) })) throw invalid;
    const passwordHash = await this.passwords.hash(password);
    const result = await this.users.update(
      { resetHash, resetUntil: MoreThan(new Date()), isActive: true },
      { passwordHash, resetHash: null, resetUntil: null, tokenVersion: () => 'token_version + 1' },
    );
    if (!result.affected) throw invalid;
    return { changed: true };
  }
}

@Controller('auth')
export class AccessController {
  constructor(private access: AccessService) {}

  @Get('google/config')
  config() { return { clientId: this.access.clientId }; }

  @Post('google')
  @UseGuards(LoginLimitGuard)
  @HttpCode(200)
  @Header('Cache-Control','no-store')
  google(@Body() dto: GoogleDto) { return this.access.googleLogin(dto); }

  @Post('google/link')
  @UseGuards(AuthGuard, LoginLimitGuard)
  @HttpCode(200)
  @Header('Cache-Control','no-store')
  link(@Body() dto: GoogleDto, @CurrentUser() user: User) { return this.access.googleLogin(dto, user); }

  @Post('forgot-password')
  @UseGuards(LoginLimitGuard)
  @HttpCode(202)
  forgot(@Body() dto: EmailDto) { return this.access.requestReset(dto.email); }

  @Post('reset-password')
  @UseGuards(LoginLimitGuard)
  @HttpCode(200)
  reset(@Body() dto: ResetDto) { return this.access.reset(dto); }
}
