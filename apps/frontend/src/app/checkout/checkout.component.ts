import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { OrderReceipt } from '@lineate/contracts';
import { CartStore } from '../cart/cart.store';
import { OrdersApiService } from './orders-api.service';

@Component({
  selector: 'app-checkout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (message()) {
      <p role="alert">{{ message() }}</p>
    } @else if (cart.pending() && !sending()) {
      <p role="status">Your last checkout is unconfirmed. Retry the same request to get your receipt.</p>
    }
    <button type="button" [disabled]="sending()" (click)="submit()">
      {{ sending() ? 'Placing order…' : cart.pending() ? 'Retry order' : 'Place order' }}
    </button>
  `,
  styles: `
    button { width: 100%; margin-top: 1rem; padding: 1rem; }
    p { margin-top: 1rem; }
  `,
})
export class CheckoutComponent {
  private readonly orders = inject(OrdersApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly cart = inject(CartStore);
  readonly sending = signal(false);
  readonly message = signal('');
  readonly confirmed = output<OrderReceipt>();
  readonly rejected = output<string>();

  submit() {
    if (this.sending()) return;
    const request = this.cart.beginCheckout();
    if (!request) {
      this.message.set('Enable browser storage to save your checkout and try again.');
      return;
    }
    this.message.set('');
    this.sending.set(true);
    this.orders.place(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: receipt => {
        this.cart.finishCheckout(request.checkoutKey, true);
        this.confirmed.emit(receipt);
      },
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        if (error.status === 400 || error.status === 409) {
          this.cart.finishCheckout(request.checkoutKey, false);
          if (error.error?.code === 'CHECKOUT_KEY_REUSED') {
            this.rejected.emit('This checkout key belongs to another order. Review your cart before trying again.');
          } else if (error.status === 400) {
            this.rejected.emit(error.error?.message || 'Check your items and quantities.');
          } else {
            this.rejected.emit('Prices or availability changed. Check your cart before ordering again.');
          }
          return;
        }
        this.message.set('We couldn’t confirm your order. Retry safely with the same checkout key.');
      },
    });
  }
}
