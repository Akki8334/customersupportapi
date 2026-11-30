import { Body, Controller, Get, Param, Post, Patch, Query, Req, UseGuards, ForbiddenException, ValidationPipe, NotFoundException } from '@nestjs/common';
import { IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { JwtGuard } from './auth';
import { PrismaService } from './prisma';

const TicketPriorities = { LOW: 'LOW', MEDIUM: 'MEDIUM', HIGH: 'HIGH', CRITICAL: 'CRITICAL' } as const;
const TicketStatuses = { OPEN: 'OPEN', PENDING: 'PENDING', IN_PROGRESS: 'IN_PROGRESS', ESCALATED: 'ESCALATED', RESOLVED: 'RESOLVED', CLOSED: 'CLOSED' } as const;
class CreateTicketDto {
  @IsString() @MinLength(3) @MaxLength(180) subject!: string;
  @IsString() @MinLength(3) @MaxLength(20000) description!: string;
  @IsEmail() customerEmail!: string;
  @IsString() @MaxLength(120) customerName!: string;
  @IsOptional() @IsEnum(TicketPriorities) priority?: keyof typeof TicketPriorities;
}
class UpdateTicketDto {
  @IsOptional() @IsEnum(TicketStatuses) status?: keyof typeof TicketStatuses;
  @IsOptional() @IsEnum(TicketPriorities) priority?: keyof typeof TicketPriorities;
}
class CreateCommentDto {
  @IsString() @MinLength(1) @MaxLength(20000) body!: string;
  @IsOptional() internal?: boolean;
}

@Controller('tickets')
@UseGuards(JwtGuard)
export class TicketsController {
  constructor(private db: PrismaService) {}
  @Get() async list(@Req() req: any, @Query('status') status?: string, @Query('page') page = '1') {
    if (req.user.role === 'CUSTOMER') throw new ForbiddenException('Customer portal access is not available yet');
    const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
    const valid = ['OPEN','PENDING','IN_PROGRESS','ESCALATED','RESOLVED','CLOSED'];
    const where = { organizationId: req.user.organizationId, ...(valid.includes(status ?? '') ? { status: status as any } : {}) };
    const [data,total] = await this.db.$transaction([
      this.db.ticket.findMany({ where, include: { customer: { select: { id:true, name:true, email:true } }, assignee: { select: { id:true, name:true } }, category: true }, orderBy: { updatedAt: 'desc' }, take: 25, skip: (pageNumber-1)*25 }),
      this.db.ticket.count({ where })
    ]);
    return { data, page: pageNumber, pageSize: 25, total };
  }
  @Post() async create(@Req() req: any, @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, expectedType: CreateTicketDto })) body: CreateTicketDto) {
    if (req.user.role === 'CUSTOMER') throw new ForbiddenException('Customer portal ticket creation is not available yet');
    const orgId = req.user.organizationId;
    const email = body.customerEmail.trim().toLowerCase();
    return this.db.$transaction(async tx => {
      const customer = await tx.customerProfile.upsert({ where: { organizationId_email: { organizationId: orgId, email } }, update: { name: body.customerName.trim() }, create: { organizationId: orgId, email, name: body.customerName.trim() } });
      const ticket = await tx.ticket.create({ data: { organizationId: orgId, customerId: customer.id, subject: body.subject.trim(), description: body.description.trim(), priority: body.priority ?? 'MEDIUM' } });
      await tx.ticketActivity.create({ data: { ticketId: ticket.id, actorId: req.user.sub, action: 'TICKET_CREATED', details: { source: 'api' } } });
      return ticket;
    });
  }
  @Get(':id') async detail(@Req() req: any, @Param('id') id: string) {
    if (req.user.role === 'CUSTOMER') throw new ForbiddenException('Customer portal access is not available yet');
    return this.db.ticket.findFirstOrThrow({ where: { id, organizationId: req.user.organizationId }, include: { customer: true, assignee: { select: { id:true, name:true } }, comments: { include: { author: { select: { id:true, name:true } } }, orderBy: { createdAt: 'asc' } }, activities: { orderBy: { createdAt: 'desc' }, take: 30 } } });
  }
  @Patch(':id') async update(@Req() req: any, @Param('id') id: string, @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, expectedType: UpdateTicketDto })) body: UpdateTicketDto) {
    if (req.user.role === 'CUSTOMER') throw new ForbiddenException('Customer ticket updates are not available yet');
    const orgId = req.user.organizationId;
    return this.db.$transaction(async tx => {
      const current = await tx.ticket.findFirst({ where: { id, organizationId: orgId } });
      if (!current) throw new NotFoundException('Ticket not found');
      const updated = await tx.ticket.update({ where: { id }, data: { ...body, resolvedAt: body.status === 'RESOLVED' || body.status === 'CLOSED' ? new Date() : body.status ? null : undefined } });
      await tx.ticketActivity.create({ data: { ticketId: id, actorId: req.user.sub, action: 'TICKET_UPDATED', details: { before: { status: current.status, priority: current.priority }, after: { status: updated.status, priority: updated.priority } } } });
      return updated;
    });
  }
  @Post(':id/comments') async comment(@Req() req: any, @Param('id') id: string, @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, expectedType: CreateCommentDto })) body: CreateCommentDto) {
    if (req.user.role === 'CUSTOMER') throw new ForbiddenException('Customer replies are not available yet');
    const ticket = await this.db.ticket.findFirst({ where: { id, organizationId: req.user.organizationId }, select: { id: true } });
    if (!ticket) throw new NotFoundException('Ticket not found');
    return this.db.ticketComment.create({ data: { ticketId: id, authorId: req.user.sub, body: body.body.trim(), internal: body.internal ?? false } });
  }
}
