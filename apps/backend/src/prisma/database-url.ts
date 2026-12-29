import 'dotenv/config';

export const databaseUrl =
  process.env.DATABASE_URL ?? 'postgresql://lineate:lineate_local@127.0.0.1:5433/lineate';
