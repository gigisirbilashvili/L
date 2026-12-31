import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogApiService } from '../../catalog/catalog-api.service';
import { CartItemComponent } from '../cart-item/cart-item.component';
import { CartSummaryComponent } from '../cart-summary/cart-summary.component';
import { CartStore } from '../cart.store';
import { CheckoutComponent } from '../../checkout/checkout.component';
import { OrderConfirmationComponent } from '../../checkout/order-confirmation/order-confirmation.component';
import type { OrderReceipt } from '@lineate/contracts';

@Component({
  selector: 'app-cart-page',
  imports: [RouterLink, CartItemComponent, CartSummaryComponent, CheckoutComponent, OrderConfirmationComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cart-page.component.html',
  styleUrl: './cart-page.component.css',
})
export class CartPageComponent {
  private readonly api = inject(CatalogApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly cart = inject(CartStore);
  readonly review = inject(ActivatedRoute).snapshot.data['review'] === true || this.cart.pending();
  readonly receipt = signal<OrderReceipt | null>(null);
  readonly rejection = signal('');
  readonly status = signal<'loading' | 'error' | 'ready'>('loading');

  constructor() {
    if (this.cart.count() && !this.cart.pending()) this.refresh();
  }

  rejected(message: string) {
    this.rejection.set(message);
    this.refresh();
  }

  refresh() {
    this.status.set('loading');
    this.api.getProducts().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: products => {
        this.cart.refresh(products);
        this.status.set('ready');
      },
      error: () => this.status.set('error'),
    });
  }
}
