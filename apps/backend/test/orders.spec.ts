import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/create-app';
import { databaseUrl } from '../src/prisma/database-url';
import { PrismaService } from '../src/prisma/prisma.service';

const database = new URL(databaseUrl);
const isolated = database.hostname === 'test-db' && database.pathname === '/lineate_test';
const describeOrders = isolated ? describe : describe.skip;

describeOrders('POST /api/orders', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const productId: string = randomUUID();
  const line = { productId, expectedUnitPriceCents: 895, quantity: 1 };
  const post = (checkoutKey: string, items = [line]) =>
    request(app.getHttpServer()).post('/api/orders').send({ checkoutKey, items });
  const stock = async () => (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).stock;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.product.create({ data: {
      id: productId, name: 'Test pen', description: 'Test', imageUrl: '/pen.webp',
      stock: 1, unitPriceCents: 895,
    } });
  });

  afterAll(async () => {
    try {
      const orders = await prisma.order.findMany({ where: { items: { some: { productId } } } });
      const where = { id: { in: orders.map(order => order.id) } };
      await prisma.orderItem.deleteMany({ where: { orderId: where.id } });
      await prisma.order.deleteMany({ where });
      await prisma.product.delete({ where: { id: productId } });
    } finally {
      await app.close();
    }
  });

  beforeEach(async () => {
    await prisma.product.update({ where: { id: productId }, data: { stock: 1, unitPriceCents: 895, name: 'Test pen' } });
  });

  it('rejects client totals, stale prices and missing products without a partial purchase', async () => {
    const checkoutKey = randomUUID();
    await request(app.getHttpServer()).post('/api/orders').send({ checkoutKey, items: [line], totalCents: 1 }).expect(400);
    const missing = randomUUID();
    const result = await post(checkoutKey, [
      { ...line, expectedUnitPriceCents: 1 }, { ...line, productId: missing },
    ]).expect(409);
    expect(result.body.issues).toEqual(expect.arrayContaining([
      { productId, code: 'PRICE_CHANGED', unitPriceCents: 895 },
      { productId: missing, code: 'PRODUCT_UNAVAILABLE' },
    ]));
    expect(await stock()).toBe(1);
    expect(await prisma.order.count({ where: { checkoutKey } })).toBe(0);
  });

  it('stores snapshots and replays them even after the catalog changes', async () => {
    const key = randomUUID();
    const mug = await prisma.product.findFirstOrThrow({ where: { stock: { gt: 2 }, id: { not: productId } } });
    const second = { productId: mug.id, expectedUnitPriceCents: mug.unitPriceCents, quantity: 2 };
    try {
      const result = await post(key, [line, second]).expect(201);
      const total = 895 + 2 * mug.unitPriceCents;
      expect(result.body).toMatchObject({
        currency: 'USD', subtotalCents: total, totalCents: total,
        items: expect.arrayContaining([
          { productId, productName: 'Test pen', quantity: 1, unitPriceCents: 895, lineTotalCents: 895 },
          { productId: mug.id, productName: mug.name, quantity: 2, unitPriceCents: mug.unitPriceCents,
            lineTotalCents: 2 * mug.unitPriceCents },
        ]),
      });
      expect(await stock()).toBe(0);
      await prisma.product.update({ where: { id: productId }, data: { name: 'Renamed', unitPriceCents: 999 } });
      await post(key, [second, line]).expect(200, result.body);
      await post(key).expect(409, { code: 'CHECKOUT_KEY_REUSED' });
      expect(await prisma.product.findUniqueOrThrow({ where: { id: mug.id } })).toMatchObject({ stock: mug.stock - 2 });
    } finally {
      await prisma.product.update({ where: { id: mug.id }, data: { stock: mug.stock, updatedAt: mug.updatedAt } });
    }
  });

  it('rolls back the order and its lines when an inventory write fails', async () => {
    const key = randomUUID();
    // Fail after the nested order write, only for this isolated fixture.
    await prisma.$executeRawUnsafe(`
      CREATE FUNCTION reject_test_purchase() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Forced inventory failure';
      END $$
    `);
    try {
      await prisma.$executeRawUnsafe(`
        CREATE TRIGGER reject_test_sale BEFORE UPDATE ON "Product"
        FOR EACH ROW WHEN (OLD.id = '${productId}'::uuid AND NEW.stock < OLD.stock)
        EXECUTE FUNCTION reject_test_purchase()
      `);
      await post(key).expect(500);
      expect(await stock()).toBe(1);
      expect(await prisma.order.count({ where: { checkoutKey: key } })).toBe(0);
      expect(await prisma.orderItem.count({ where: { productId, order: { checkoutKey: key } } })).toBe(0);
    } finally {
      await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS reject_test_sale ON "Product"');
      await prisma.$executeRawUnsafe('DROP FUNCTION reject_test_purchase()');
    }
  });

  it.each([true, false])('serializes competing purchases, same key = %s', async sameKey => {
    const key = randomUUID();
    const other = sameKey ? key : randomUUID();
    const results = await Promise.all([post(key), post(other)]);
    expect(results.map(r => r.status).sort()).toEqual(sameKey ? [200, 201] : [201, 409]);
    if (sameKey) expect(results[0].body).toEqual(results[1].body);
    expect(await stock()).toBe(0);
    expect(await prisma.order.count({ where: { checkoutKey: { in: [key, other] } } })).toBe(1);
  });
});
