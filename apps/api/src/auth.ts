import { Body, CanActivate, Controller, ExecutionContext, Injectable, Post, Req, UnauthorizedException, UseGuards, ConflictException, BadRequestException, ValidationPipe } from '@nestjs/common';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { createHash } from 'node:crypto';
import * as argon2 from 'argon2';
import { SignJWT, jwtVerify } from 'jose';
import { PrismaService } from './prisma';

class RegisterDto {
  @IsString() name!: string;
  @IsEmail() email!: string;
  @IsString() @MinLength(12) password!: string;
  @IsString() organization!: string;
}
class LoginDto { @IsEmail() email!: string; @IsString() password!: string; }
const secret = () => {
  const value = process.env.JWT_ACCESS_SECRET;
  if (!value || value.length < 32) throw new Error('JWT_ACCESS_SECRET must be at least 32 characters');
  return new TextEncoder().encode(value);
};

@Injectable()
export class AuthService {
  constructor(private db: PrismaService) {}
  async register(input: RegisterDto) {
    const email = input.email.trim().toLowerCase();
    const slug = input.organization.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug) throw new BadRequestException('Organization name must include letters or numbers');
    if (await this.db.user.findUnique({ where: { email } })) throw new ConflictException('Email is already registered');
    if (await this.db.organization.findUnique({ where: { slug } })) throw new ConflictException('Organization name is already in use');
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const user = await this.db.$transaction(async tx => {
      const created = await tx.user.create({ data: { email, name: input.name.trim(), passwordHash } });
      const org = await tx.organization.create({ data: { name: input.organization.trim(), slug } });
      await tx.organizationMember.create({ data: { organizationId: org.id, userId: created.id, role: 'ORG_ADMIN' } });
      return { id: created.id, email: created.email, name: created.name, organizationId: org.id, role: 'ORG_ADMIN' as const };
    });
    return this.issue(user);
  }
  async login(input: LoginDto) {
    const user = await this.db.user.findUnique({ where: { email: input.email.trim().toLowerCase() }, include: { memberships: { where: { status: 'ACTIVE' }, take: 1, orderBy: { createdAt: 'asc' } } } });
    if (!user || !(await argon2.verify(user.passwordHash, input.password))) throw new UnauthorizedException('Invalid email or password');
    const membership = user.memberships[0];
    if (!membership) throw new UnauthorizedException('No active organization membership');
    return this.issue({ id: user.id, email: user.email, name: user.name, organizationId: membership.organizationId, role: membership.role });
  }
  private async issue(claims: {id:string;email:string;name:string;organizationId:string;role:string}) {
    const token = await new SignJWT({ email: claims.email, name: claims.name, organizationId: claims.organizationId, role: claims.role })
      .setProtectedHeader({ alg: 'HS256' }).setSubject(claims.id).setIssuedAt().setExpirationTime('15m').sign(secret());
    return { accessToken: token, tokenType: 'Bearer', expiresIn: 900, user: claims };
  }
  async verify(token: string) {
    try { const { payload } = await jwtVerify(token, secret()); return payload; }
    catch { throw new UnauthorizedException('Invalid or expired access token'); }
  }
}

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    req.user = await this.auth.verify(header.slice(7));
    if (!req.user.sub || !req.user.organizationId) throw new UnauthorizedException();
    return true;
  }
}

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}
  @Post('register') register(@Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, expectedType: RegisterDto })) body: RegisterDto) { return this.auth.register(body); }
  @Post('login') login(@Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, expectedType: LoginDto })) body: LoginDto) { return this.auth.login(body); }
  @UseGuards(JwtGuard) @Post('logout') logout(@Req() req: any) { return { success: true, userId: req.user.sub }; }
}
