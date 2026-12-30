import { computed, Injectable, signal } from '@angular/core';
import type { CatalogProduct } from '@lineate/contracts';

interface Selection {
  productId: string;
  quantity: number;
  expectedUnitPriceCents: number;
}

const storageKey = 'lineate.cart.v1';

function restore(): Selection[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(saved)) return [];
    const products = new Map<string, Selection>();
    for (const item of saved) {
      const { productId, quantity, expectedUnitPriceCents } = item ?? {};
      if (typeof productId !== 'string' || !productId.trim() ||
          !Number.isSafeInteger(quantity) || quantity < 1 ||
          !Number.isSafeInteger(expectedUnitPriceCents) || expectedUnitPriceCents < 0) continue;
      products.set(productId, { productId, quantity, expectedUnitPriceCents });
    }
    return [...products.values()];
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly items = signal(restore());
  private readonly products = signal(new Map<string, CatalogProduct>());
  private readonly storageFailed = signal(false);
  readonly temporary = this.storageFailed.asReadonly();
  readonly count = computed(() => this.items().reduce((sum, line) => sum + line.quantity, 0));

  readonly lines = computed(() => this.items().map(line => {
    const product = this.products().get(line.productId);
    const available = !!product && line.quantity <= product.stock;
    const priceChanged = !!product && line.expectedUnitPriceCents !== product.unitPriceCents;
    return {
      ...line, product, available, priceChanged,
      lineTotalCents: available ? product.unitPriceCents * line.quantity : 0,
    };
  }));

  readonly subtotalCents = computed(() => this.lines().reduce((sum, line) => sum + line.lineTotalCents, 0));
  readonly totalCents = computed(() => this.subtotalCents());
  readonly ready = computed(() => this.count() > 0 &&
    this.lines().every(line => line.available && !line.priceChanged));

  refresh(products: CatalogProduct[]) {
    this.products.set(new Map(products.map(product => [product.id, product])));
  }

  quantity(id: string) {
    return this.items().find(line => line.productId === id)?.quantity ?? 0;
  }

  add(product: CatalogProduct) {
    const quantity = this.quantity(product.id);
    if (quantity >= product.stock) return;
    if (quantity) {
      this.setQuantity(product.id, quantity + 1);
      return;
    }
    this.save([...this.items(), {
      productId: product.id, quantity: 1, expectedUnitPriceCents: product.unitPriceCents,
    }]);
  }

  setQuantity(id: string, quantity: number) {
    const product = this.products().get(id);
    if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > product.stock) return;
    this.save(this.items().map(line => line.productId === id ? { ...line, quantity } : line));
  }

  acceptPrice(id: string) {
    const product = this.products().get(id);
    if (!product) return;
    this.save(this.items().map(line => line.productId === id
      ? { ...line, expectedUnitPriceCents: product.unitPriceCents } : line));
  }

  remove(id: string) {
    this.save(this.items().filter(line => line.productId !== id));
  }

  private save(lines: Selection[]) {
    this.items.set(lines);
    try {
      localStorage.setItem(storageKey, JSON.stringify(lines));
      this.storageFailed.set(false);
    } catch {
      this.storageFailed.set(true);
    }
  }
}

export type CartLine = ReturnType<CartStore['lines']>[number];
