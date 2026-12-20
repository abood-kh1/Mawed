import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class LoginLimitGuard implements CanActivate {
  private readonly attempts = new Map<string, number>();
  private resetAt = Date.now() + 60_000;

  canActivate(context: ExecutionContext) {
    const ip = context.switchToHttp().getRequest<Request>().ip ?? 'unknown';
    if (Date.now() >= this.resetAt) {
      this.attempts.clear();
      this.resetAt = Date.now() + 60_000;
    }
    const count = this.attempts.get(ip) ?? 0;
    if (count >= 10) throw new HttpException('Too many sign-in attempts. Try again in a minute.', 429);
    this.attempts.set(ip, count + 1);
    return true;
  }
}
