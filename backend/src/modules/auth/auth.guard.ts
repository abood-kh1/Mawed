import {
  CanActivate, createParamDecorator, ExecutionContext, Inject, Injectable, SetMetadata, UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { isUUID } from 'class-validator';
import type { Request } from 'express';
import { User } from '../../database/entities';
import { TOKEN_AUDIENCE, TOKEN_ISSUER } from './auth.service';
import { UserRepository } from './users.repository';

type AuthRequest = Request & { user: User };
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) =>
  ctx.switchToHttp().getRequest<AuthRequest>().user,
);
const rolesKey = 'mawed.roles';
export const Roles = (...values: User['role'][]) => SetMetadata(rolesKey, values);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, @Inject(UserRepository) private readonly users: UserRepository) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthRequest>();
    const match = /^Bearer ([A-Za-z0-9_.-]{1,2048})$/i.exec(req.headers.authorization ?? '');
    if (!match) throw new UnauthorizedException();
    let subject: string;
    let version: number | undefined;
    try {
      const token = await this.jwt.verifyAsync<{ sub?: string; exp?: number; version?: number }>(match[1], {
        algorithms: ['HS256'], issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE,
      });
      if (!token.sub || !isUUID(token.sub) || !Number.isInteger(token.exp)) throw new Error();
      subject = token.sub;
      version = token.version;
    } catch {
      throw new UnauthorizedException();
    }
    const user = await this.users.findById(subject);
    if (!user?.isActive || user.tokenVersion !== version) throw new UnauthorizedException();
    req.user = user;
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<User['role'][]>(rolesKey, [ctx.getHandler(), ctx.getClass()]);
    const user = ctx.switchToHttp().getRequest<AuthRequest>().user;
    return !roles?.length || (!!user && roles.includes(user.role));
  }
}
