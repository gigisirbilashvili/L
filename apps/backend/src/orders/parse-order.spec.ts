import { randomUUID } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { parseOrder } from './parse-order';

const checkoutKey = randomUUID();
const line = { productId: randomUUID(), quantity: 1, expectedUnitPriceCents: 1250 };

it.each([
  null, {}, { items: [] }, { checkoutKey: 'invalid', items: [line] },
  { checkoutKey, items: [] }, { checkoutKey, items: [null] },
  { checkoutKey, items: [line, { ...line, productId: line.productId.toUpperCase() }] },
  { checkoutKey, items: [line], totalCents: 1 },
  ...[{ quantity: 0 }, { quantity: 1.1 }, { quantity: '1' }, { quantity: 2147483648 },
    { expectedUnitPriceCents: -1 }, { productId: 'x' }, { price: 1 }].map(change => ({
    checkoutKey, items: [{ ...line, ...change }],
  })),
])('rejects invalid order %#', body => {
  expect(() => parseOrder(body)).toThrow(BadRequestException);
});
