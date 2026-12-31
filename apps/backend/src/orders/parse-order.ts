import { BadRequestException } from '@nestjs/common';
import type { CreateOrderRequest } from '@lineate/contracts';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const maxInt = 2147483647;

function identifier(value: unknown) {
  if (typeof value !== 'string' || !uuid.test(value)) {
    throw new BadRequestException('Checkout and product IDs must be UUIDs.');
  }
  return value.toLowerCase();
}

function integer(value: unknown, min: number, field: string) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > maxInt) {
    throw new BadRequestException(`${field} must be an integer between ${min} and ${maxInt}.`);
  }
  return value;
}

function fields(value: unknown, keys: string[]): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== keys.length || !keys.every(key => Object.hasOwn(value, key))) {
    throw new BadRequestException(`Expected exactly these fields: ${keys.join(', ')}.`);
  }
}

export function parseOrder(body: unknown): CreateOrderRequest {
  fields(body, ['checkoutKey', 'items']);
  const checkoutKey = identifier(body.checkoutKey);
  if (!Array.isArray(body.items) || !body.items.length) {
    throw new BadRequestException('Choose at least one product.');
  }
  const ids = new Set<string>();
  const items = body.items.map((item: unknown) => {
    fields(item, ['productId', 'quantity', 'expectedUnitPriceCents']);
    const productId = identifier(item.productId);
    if (ids.has(productId)) throw new BadRequestException('Each product must appear once.');
    ids.add(productId);
    return {
      productId,
      quantity: integer(item.quantity, 1, 'Quantity'),
      expectedUnitPriceCents: integer(item.expectedUnitPriceCents, 0, 'Expected price'),
    };
  });
  items.sort((a, b) => a.productId.localeCompare(b.productId));
  return { checkoutKey, items };
}
