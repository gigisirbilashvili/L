import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CartStore } from '../cart.store';

@Component({
  selector: 'app-cart-preview',
  imports: [CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cart-preview.component.html',
  styleUrl: './cart-preview.component.css',
})
export class CartPreviewComponent {
  readonly cart = inject(CartStore);
}
