import type { CatalogProduct } from '@lineate/contracts';
import { CartStore } from './cart.store';

const pen: CatalogProduct = {
  id: 'pen', name: 'Pen', imageUrl: '/pen.webp', unitPriceCents: 895, stock: 3,
};

describe('CartStore', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => jest.restoreAllMocks());

  it('restores quantities and calculates line totals in cents from current catalog data', () => {
    const cart = new CartStore();
    cart.refresh([pen]);
    cart.add(pen);
    cart.add(pen);
    const restored = new CartStore();
    restored.refresh([pen]);
    expect(restored.count()).toBe(2);
    expect(restored.lines()[0].lineTotalCents).toBe(1790);
    expect(restored.totalCents()).toBe(1790);
    restored.remove(pen.id);
    expect(new CartStore().count()).toBe(0);
    expect(restored.ready()).toBe(false);
  });

  it('rejects invalid quantities and requires review when stock or price changes', () => {
    const cart = new CartStore();
    cart.refresh([pen]);
    cart.add(pen);
    for (const n of [0, -1, NaN, 1.2, 4]) cart.setQuantity(pen.id, n);
    expect(cart.count()).toBe(1);
    cart.setQuantity(pen.id, 3);
    cart.refresh([]);
    expect(cart.ready()).toBe(false);
    cart.refresh([{ ...pen, stock: 1, unitPriceCents: 950 }]);
    expect(cart.ready()).toBe(false);
    cart.setQuantity(pen.id, 1);
    expect(cart.ready()).toBe(false);
    cart.acceptPrice(pen.id);
    expect(cart.ready()).toBe(true);
    expect(cart.totalCents()).toBe(950);
  });

  it('discards malformed data and merges duplicate IDs into one valid line', () => {
    localStorage.setItem('lineate.cart.v1', '{');
    expect(new CartStore().count()).toBe(0);
    const valid = { productId: pen.id, expectedUnitPriceCents: 895, quantity: 1 };
    localStorage.setItem('lineate.cart.v1', JSON.stringify([null, valid, valid, { ...valid, quantity: -1 }]));
    expect(new CartStore().count()).toBe(1);
  });

  it('keeps working in memory when browser storage is blocked', () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const cart = new CartStore();
    cart.refresh([pen]);
    cart.add(pen);
    expect(cart.temporary()).toBe(true);
    expect(cart.count()).toBe(1);
  });
});
