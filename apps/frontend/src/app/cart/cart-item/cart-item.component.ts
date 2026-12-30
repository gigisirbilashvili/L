import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { CartLine } from '../cart.store';

@Component({
  selector: 'app-cart-item',
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cart-item.component.html',
  styleUrl: './cart-item.component.css',
})
export class CartItemComponent {
  readonly line = input.required<CartLine>();
  readonly review = input.required<boolean>();
  readonly quantityChange = output<number>();
  readonly remove = output<void>();
  readonly acceptPrice = output<void>();
}
