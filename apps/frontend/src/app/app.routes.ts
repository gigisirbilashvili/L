import type { Routes } from '@angular/router';
import { CartPageComponent } from './cart/cart-page/cart-page.component';
import { CatalogPageComponent } from './catalog/catalog-page/catalog-page.component';

export const routes: Routes = [
  { path: '', component: CatalogPageComponent, title: 'Everyday essentials | Lineate' },
  { path: 'cart', component: CartPageComponent, title: 'Your cart | Lineate' },
  { path: 'checkout', component: CartPageComponent, data: { review: true }, title: 'Review order | Lineate' },
  { path: '**', redirectTo: '' },
];
