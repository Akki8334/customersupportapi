import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  databaseAvailable = false;
  async onModuleInit() {
    try {
      await this.$connect();
      this.databaseAvailable = true;
    } catch {
      // Keep health and diagnostic endpoints available while a local database is starting.
      console.error('PostgreSQL is unavailable; database-backed API requests will fail until it is reachable.');
    }
  }
  async onModuleDestroy() { await this.$disconnect(); }
}
