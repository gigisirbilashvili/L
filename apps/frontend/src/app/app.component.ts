import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CartPreviewComponent } from './cart/cart-preview/cart-preview.component';
import { CatalogPageComponent } from './catalog/catalog-page/catalog-page.component';

@Component({
  selector: 'app-root',
  imports: [CartPreviewComponent, CatalogPageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.component.css',
  template: `
    <header>
      <div class="container">
        <span class="brand"><span class="mark" aria-hidden="true"></span>Lineate</span>
        <app-cart-preview />
      </div>
    </header>
    <main class="container">
      <app-catalog-page />
    </main>
  `,
})
export class AppComponent {}
