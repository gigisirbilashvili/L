import { Injectable } from '@nestjs/common';
import type { CatalogProduct } from '@lineate/contracts';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<CatalogProduct[]> {
    return this.prisma.product.findMany({
      select: {
        id: true,
        name: true,
        imageUrl: true,
        unitPriceCents: true,
        stock: true,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }
}
