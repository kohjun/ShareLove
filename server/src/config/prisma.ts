// Prisma 클라이언트 싱글톤. (연결은 첫 쿼리 시 lazy 하게 맺어진다)
import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
