import { defineConfig } from 'prisma/config';
import { databaseUrl } from './apps/backend/src/prisma/database-url';

export default defineConfig({
  schema: 'apps/backend/prisma/schema.prisma',
  migrations: {
    path: 'apps/backend/prisma/migrations',
    seed: 'ts-node -P apps/backend/tsconfig.json apps/backend/prisma/seed.ts',
  },
  datasource: { url: databaseUrl },
});
