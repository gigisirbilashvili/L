import { computed, Injectable, signal } from '@angular/core';
import type { CatalogProduct, CreateOrderRequest, OrderSelection } from '@lineate/contracts';

const storageKey = 'lineate.cart.v1';

function restore(): { items: OrderSelection[]; checkoutKey?: string } {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    const pending = !Array.isArray(saved);
    const rows = pending ? (saved as Partial<CreateOrderRequest> | null)?.items : saved;
    if (!Array.isArray(rows)) return { items: [] };
    const products = new Map<string, OrderSelection>();
    for (const item of rows) {
      const { productId, quantity, expectedUnitPriceCents } = item ?? {};
      if (typeof productId !== 'string' || !productId.trim() ||
          !Number.isSafeInteger(quantity) || quantity < 1 ||
          !Number.isSafeInteger(expectedUnitPriceCents) || expectedUnitPriceCents < 0) continue;
      products.set(productId, { productId, quantity, expectedUnitPriceCents });
    }
    const items = [...products.values()];
    if (pending && items.length && items.length === rows.length) {
      const key = (saved as CreateOrderRequest).checkoutKey;
      if (typeof key === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(key)) {
        return { items, checkoutKey: key };
      }
    }
    return { items };
  } catch {
    return { items: [] };
  }
}

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly state = signal(restore());
  private readonly items = computed(() => this.state().items);
  readonly pending = computed(() => !!this.state().checkoutKey);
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

  beginCheckout(): CreateOrderRequest | undefined {
    const { items, checkoutKey } = this.state();
    if (checkoutKey) return { checkoutKey, items };
    if (!this.ready()) return;
    try {
      const request = { checkoutKey: crypto.randomUUID(), items };
      localStorage.setItem(storageKey, JSON.stringify(request));
      this.state.set(request);
      this.storageFailed.set(false);
      return request;
    } catch {
      this.storageFailed.set(true);
      return;
    }
  }

  finishCheckout(key: string, purchased: boolean) {
    if (this.state().checkoutKey !== key) return;
    this.state.set({ items: purchased ? [] : this.items() });
    this.save(this.items());
  }

  private save(lines: OrderSelection[]) {
    if (this.pending()) return;
    this.state.set({ items: lines });
    try {
      localStorage.setItem(storageKey, JSON.stringify(lines));
      this.storageFailed.set(false);
    } catch {
      this.storageFailed.set(true);
    }
  }
}

export type CartLine = ReturnType<CartStore['lines']>[number];
