import 'reflect-metadata';
import dotenv from 'dotenv';
import { resolve } from 'node:path';
dotenv.config({ path: resolve(__dirname, '../../../.env') });
import { Body, Controller, Get, Module, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AuthController, AuthService, JwtGuard } from './auth';
import { PrismaService } from './prisma';
import { TicketsController } from './tickets';
import { AiController, AssistantAccessGuard } from './ai';

@Controller('health') class HealthController {
  constructor(private db: PrismaService) {}
  @Get() check() { return { status: this.db.databaseAvailable ? 'ok' : 'degraded', service: 'supportai-api', dependencies: { postgres: this.db.databaseAvailable ? 'connected' : 'unavailable' } }; }
}
@Module({ controllers: [HealthController,AuthController,TicketsController,AiController], providers: [PrismaService,AuthService,JwtGuard,AssistantAccessGuard] }) class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: process.env.WEB_ORIGIN?.split(',') ?? ['http://localhost:3000'], credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  const swagger = new DocumentBuilder().setTitle('SupportAI API').setDescription('Tenant-scoped customer support API').setVersion('1.0').addBearerAuth().build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swagger));
  await app.listen(Number(process.env.PORT ?? 4000));
}
bootstrap();
