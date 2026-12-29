import type { INestApplication } from '@nestjs/common';
import type { CatalogProduct } from '@lineate/contracts';
import request from 'supertest';
import { seedProducts } from '../prisma/products';
import { createApp } from '../src/create-app';
import { databaseUrl } from '../src/prisma/database-url';
import { PrismaService } from '../src/prisma/prisma.service';

// Only the isolated Compose test service supplies this database.
const database = new URL(databaseUrl);
const isTestDatabase = database.hostname === 'test-db' && database.pathname === '/lineate_test';
const describeDatabase = isTestDatabase ? describe : describe.skip;

describeDatabase('Product catalog', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('GET /api/products returns the current public catalog including sold-out items', async () => {
    const rows = await prisma.product.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
    const expected: CatalogProduct[] = rows.map(({ id, name, imageUrl, unitPriceCents, stock }) => ({
      id, name, imageUrl, unitPriceCents, stock,
    }));

    await request(app.getHttpServer())
      .get('/api/products')
      .expect('Content-Type', /json/)
      .expect(200, expected);
  });

  it('seeds available, last-unit and sold-out products', async () => {
    const products = await prisma.product.findMany();
    expect(products.some(product => product.stock > 1)).toBe(true);
    expect(products.some(product => product.stock === 1)).toBe(true);
    expect(products.some(product => product.stock === 0)).toBe(true);
  });

  it('preserves edited prices and stock when seeding again', async () => {
    await prisma.$transaction(async tx => {
      const product = await tx.product.findFirstOrThrow({ where: { stock: 1 } });
      const where = { id: product.id };
      const edited = await tx.product.update({
        where,
        data: { stock: 0, unitPriceCents: product.unitPriceCents + 1 },
      });

      expect(await seedProducts(tx)).toEqual({ count: 0 });
      expect(await tx.product.findUniqueOrThrow({ where })).toEqual(edited);
      await tx.product.update({ where, data: product });
    });
  });

  it.each(['stock', 'unitPriceCents'] as const)('rejects a negative %s', async field => {
    const product = await prisma.product.findFirstOrThrow();
    await expect(prisma.product.update({
      where: { id: product.id },
      data: { [field]: -1 },
    })).rejects.toThrow(`Product_${field}_nonnegative`);
  });
});
