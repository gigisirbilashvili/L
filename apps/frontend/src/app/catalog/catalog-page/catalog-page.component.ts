import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { CatalogProduct } from '@lineate/contracts';
import { CartStore } from '../../cart/cart.store';
import { CatalogApiService } from '../catalog-api.service';
import { ProductCardComponent } from '../product-card/product-card.component';

type CatalogState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; products: CatalogProduct[] };

@Component({
  selector: 'app-catalog-page',
  imports: [ProductCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalog-page.component.html',
  styleUrl: './catalog-page.component.css',
})
export class CatalogPageComponent {
  private readonly api = inject(CatalogApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly cart = inject(CartStore);
  readonly catalog = signal<CatalogState>({ status: 'loading' });
  readonly inStockOnly = signal(false);

  readonly visibleProducts = computed(() => {
    const state = this.catalog();
    if (state.status !== 'ready') return [];
    return this.inStockOnly() ? state.products.filter(product => product.stock > 0) : state.products;
  });

  constructor() {
    this.load();
  }

  load() {
    this.catalog.set({ status: 'loading' });
    this.api.getProducts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: products => {
        this.cart.refresh(products);
        this.catalog.set({ status: 'ready', products });
      },
      error: () => this.catalog.set({ status: 'error' }),
    });
  }
}
