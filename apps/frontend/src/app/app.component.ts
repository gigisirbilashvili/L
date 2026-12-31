import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { CartStore } from './cart/cart.store';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.component.css',
  template: `
    <header>
      <div class="container">
        <a class="brand" routerLink="/"><span class="mark" aria-hidden="true"></span>Lineate</a>
        <a class="open-cart" [routerLink]="cart.pending() ? '/checkout' : '/cart'">
          <span class="bag" aria-hidden="true"></span>
          Cart <span class="count" aria-live="polite" aria-atomic="true">{{ cart.count() }}</span>
        </a>
      </div>
    </header>
    <main class="container">
      @if (cart.temporary()) {
        <p role="alert">Browser storage is unavailable. Cart changes may be lost on reload.</p>
      }
      @if (cart.pending()) {
        <p role="status">Checkout pending. <a routerLink="/checkout">Check your order</a> before editing your cart.</p>
      }
      <router-outlet />
    </main>
  `,
})
export class AppComponent {
  readonly cart = inject(CartStore);
}
