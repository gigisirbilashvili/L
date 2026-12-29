import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const prisma = new PrismaService();
  const products = new ProductsService(prisma);

  afterEach(() => jest.restoreAllMocks());
  afterAll(() => prisma.$disconnect());

  it('returns an empty catalog when there are no products', async () => {
    jest.spyOn(prisma.product, 'findMany').mockResolvedValue([]);
    await expect(products.findAll()).resolves.toEqual([]);
  });

  it('propagates a failed lookup so callers can distinguish it from an empty catalog', async () => {
    const error = new Error('Database unavailable');
    jest.spyOn(prisma.product, 'findMany').mockRejectedValue(error);
    await expect(products.findAll()).rejects.toBe(error);
  });
});
