import { computed, Injectable, signal } from '@angular/core';
import type { CatalogProduct } from '@lineate/contracts';

interface CartLine {
  product: CatalogProduct;
  quantity: number;
}

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly items = signal<CartLine[]>([]);
  readonly lines = this.items.asReadonly();
  readonly count = computed(() => this.lines().reduce((sum, line) => sum + line.quantity, 0));

  quantity(id: string) {
    return this.lines().find(line => line.product.id === id)?.quantity ?? 0;
  }

  add(product: CatalogProduct) {
    const quantity = this.quantity(product.id);
    if (quantity >= product.stock) return;

    if (quantity === 0) {
      this.items.update(lines => [...lines, { product, quantity: 1 }]);
      return;
    }
    this.items.update(lines => lines.map(line =>
      line.product.id === product.id ? { product, quantity: quantity + 1 } : line
    ));
  }

  remove(id: string) {
    this.items.update(lines => lines.filter(line => line.product.id !== id));
  }
}
