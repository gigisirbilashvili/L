import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-cart-summary',
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>Order summary</h2>
    <p>Subtotal ({{ count() }}) <span>{{ ready() ? (subtotalCents() / 100 | currency:'USD') : '—' }}</span></p>
    <p aria-live="polite">Total <span>{{ ready() ? (totalCents() / 100 | currency:'USD') : '—' }}</span></p>
  `,
  styles: `
    h2 { font: normal 1.8rem Georgia, serif; letter-spacing: -.04em; }
    p { display: flex; justify-content: space-between; margin-top: 1.25rem; }
    p:last-child { border-top: 1px solid #d0d3c9; padding-top: 1rem; font: 600 1.2rem system-ui; }
  `,
})
export class CartSummaryComponent {
  readonly count = input.required<number>();
  readonly subtotalCents = input.required<number>();
  readonly totalCents = input.required<number>();
  readonly ready = input.required<boolean>();
}
