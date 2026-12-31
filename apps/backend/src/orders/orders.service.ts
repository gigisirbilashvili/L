import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { CreateOrderRequest, OrderReceipt } from '@lineate/contracts';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type SavedOrder = Prisma.OrderGetPayload<{ include: { items: true } }>;
type ProductRow = { id: string; name: string; stock: number; unitPriceCents: number };

function receipt(order: SavedOrder): OrderReceipt {
  const { id, createdAt, currency, subtotalCents, totalCents, items } = order;
  return {
    orderId: id, createdAt: createdAt.toISOString(), currency, subtotalCents, totalCents,
    items: items.map(({ productId, productName, quantity, unitPriceCents }) => ({
      productId, productName, quantity, unitPriceCents, lineTotalCents: quantity * unitPriceCents,
    })),
  };
}

function replay(order: SavedOrder, request: CreateOrderRequest) {
  const matches = order.items.length === request.items.length && order.items.every((line, index) => {
    const item = request.items[index];
    return item.productId === line.productId && item.quantity === line.quantity &&
      item.expectedUnitPriceCents === line.unitPriceCents;
  });
  if (!matches) throw new ConflictException({ code: 'CHECKOUT_KEY_REUSED' });
  return { receipt: receipt(order), replayed: true };
}

function priceOrder(request: CreateOrderRequest, products: ProductRow[]) {
  const byId = new Map(products.map(product => [product.id, product]));
  const issues = [];
  const items = [];
  let subtotalCents = 0;
  for (const { productId, quantity, expectedUnitPriceCents } of request.items) {
    const product = byId.get(productId);
    if (!product) {
      issues.push({ productId, code: 'PRODUCT_UNAVAILABLE' });
      continue;
    }
    const { name, unitPriceCents, stock } = product;
    if (stock < quantity) issues.push({ productId, code: 'INSUFFICIENT_STOCK', stock });
    if (unitPriceCents !== expectedUnitPriceCents) {
      issues.push({ productId, code: 'PRICE_CHANGED', unitPriceCents });
    }
    items.push({ productId, productName: name, unitPriceCents, quantity });
    subtotalCents += unitPriceCents * quantity;
  }
  if (issues.length) throw new ConflictException({ code: 'CART_CHANGED', issues });
  if (subtotalCents > 2147483647) throw new BadRequestException('Reduce the order total.');
  return { subtotalCents, totalCents: subtotalCents, items: { create: items } };
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async place(request: CreateOrderRequest) {
    const { checkoutKey, items } = request;
    const query = {
      where: { checkoutKey },
      include: { items: { orderBy: { productId: 'asc' } } },
    } as const;
    const existing = await this.prisma.order.findUnique(query);
    if (existing) return replay(existing, request);

    try {
      return await this.prisma.$transaction(async tx => {
        const ids = items.map(item => Prisma.sql`${item.productId}::uuid`);
        const products = await tx.$queryRaw<ProductRow[]>`
          SELECT id, name, stock, "unitPriceCents" FROM "Product"
          WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE
        `;
        // A competing retry may have bought the last unit while we waited.
        const completed = await tx.order.findUnique(query);
        if (completed) return replay(completed, request);

        const order = await tx.order.create({
          data: { checkoutKey, ...priceOrder(request, products) },
          include: query.include,
        });
        for (const item of items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
        }
        return { receipt: receipt(order), replayed: false };
      });
    } catch (error) {
      // Disjoint carts can race on the unique key without sharing a product lock.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const winner = await this.prisma.order.findUnique(query);
        if (winner) return replay(winner, request);
      }
      throw error;
    }
  }
}
