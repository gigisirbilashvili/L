import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { CatalogProduct } from '@lineate/contracts';
import { provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';
import { AppComponent } from './app.component';

const pen: CatalogProduct = {
  id: 'pen', name: 'Brass Pen', imageUrl: '/pen.webp', unitPriceCents: 895, stock: 2,
};
const mug = { ...pen, id: 'mug', name: 'Mug', stock: 1 };

describe('AppComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function openCatalog() {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const request = TestBed.inject(HttpTestingController).expectOne({
      method: 'GET', url: '/api/products',
    });
    return { fixture, root, request };
  }

  it('loads the catalog and lets the shopper hide sold-out items', async () => {
    const { fixture, root, request } = await openCatalog();
    expect(root.textContent).toContain('Loading products');
    request.flush([pen, { ...mug, stock: 0 }]);
    fixture.detectChanges();
    expect(root.querySelectorAll('article')).toHaveLength(2);
    expect(root.textContent).toContain('Sold out');
    root.querySelector('input')!.click();
    fixture.detectChanges();
    expect(root.querySelectorAll('article')).toHaveLength(1);
    expect(root.textContent).toContain(pen.name);
  });

  it('retries a failed request and distinguishes an empty result', async () => {
    const { fixture, root, request } = await openCatalog();
    request.flush(null, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    TestBed.inject(HttpTestingController).expectOne('/api/products').flush([]);
    fixture.detectChanges();
    expect(root.textContent).toContain('No products available');
  });

  it('recovers a saved cart after a failed refresh and handles a price change at checkout', async () => {
    localStorage.setItem('lineate.cart.v1', JSON.stringify([
      { productId: pen.id, quantity: 2, expectedUnitPriceCents: pen.unitPriceCents },
    ]));
    const fixture = TestBed.createComponent(AppComponent);
    const root: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/cart');
    fixture.detectChanges();
    http.expectOne('/api/products').flush(null, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    http.expectOne('/api/products').flush([pen]);
    fixture.detectChanges();
    expect(root.textContent).toContain('$17.90');
    await router.navigateByUrl('/checkout');
    fixture.detectChanges();
    const updated = { ...pen, unitPriceCents: 1000 };
    http.expectOne('/api/products').flush([updated]);
    fixture.detectChanges();
    expect(root.textContent).toContain('Price changed');
    expect(root.querySelector('aside')?.textContent).toContain('—');
    await router.navigateByUrl('/cart');
    fixture.detectChanges();
    http.expectOne('/api/products').flush([updated]);
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('.info button')!.click();
    fixture.detectChanges();
    expect(root.querySelector('aside')?.textContent).toContain('$20.00');
    root.querySelector<HTMLButtonElement>('.remove')!.click();
    fixture.detectChanges();
    expect(root.textContent).toContain('Your cart is empty');
    expect(root.querySelector('.checkout')).toBeNull();
  });

  it('merges additions, limits stock and removes only the selected product', async () => {
    const { fixture, root, request } = await openCatalog();
    request.flush([pen, mug]);
    fixture.detectChanges();
    const [addPen, addMug] = root.querySelectorAll<HTMLButtonElement>('article button');
    addMug.click();
    addMug.click();
    addPen.click();
    addPen.click();
    fixture.detectChanges();
    expect(addMug.disabled).toBe(true);
    expect(root.querySelector('.count')?.textContent).toBe('3');
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/cart');
    TestBed.inject(HttpTestingController).expectOne('/api/products').flush([pen, mug]);
    fixture.detectChanges();
    expect(root.querySelectorAll('app-cart-item')).toHaveLength(2);
    expect(root.querySelector('aside')?.textContent).toContain('$26.85');
    root.querySelector<HTMLButtonElement>('[aria-label="Remove Mug"]')!.click();
    fixture.detectChanges();

    expect(root.querySelector('.count')?.textContent).toBe('2');
    expect(root.textContent).toContain(pen.name);
    root.querySelector<HTMLButtonElement>('[aria-label="Decrease quantity of Brass Pen"]')!.click();
    fixture.detectChanges();
    expect(root.querySelector('aside')?.textContent).toContain('$8.95');
    root.querySelector<HTMLAnchorElement>('.checkout')!.click();
    await fixture.whenStable();
    TestBed.inject(HttpTestingController).expectOne('/api/products').flush([pen]);
    fixture.detectChanges();
    expect(root.textContent).toContain('Review your order');
    expect(root.querySelector('aside')?.textContent).toContain('$8.95');
  });

  async function checkout() {
    const fixture = TestBed.createComponent(AppComponent);
    const root: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);
    await TestBed.inject(Router).navigateByUrl('/checkout');
    fixture.detectChanges();
    return { fixture, root, http };
  }

  it('recovers an uncertain order across reload and renders the saved receipt once', async () => {
    const items = [{ productId: pen.id, quantity: 2, expectedUnitPriceCents: 895 }];
    localStorage.setItem('lineate.cart.v1', JSON.stringify(items));
    const { fixture, root, http } = await checkout();
    http.expectOne('/api/products').flush([pen]);
    fixture.detectChanges();
    const submit = root.querySelector<HTMLButtonElement>('app-checkout button')!;
    submit.click();
    submit.click();
    fixture.detectChanges();
    expect(submit.disabled).toBe(true);
    const first = http.expectOne({ method: 'POST', url: '/api/orders' });
    expect(first.request.body).toEqual({ checkoutKey: expect.any(String), items });
    first.error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(root.textContent).toContain('Retry order');
    fixture.destroy();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    });
    const restored = await checkout();
    restored.http.expectNone('/api/products');
    restored.root.querySelector<HTMLButtonElement>('app-checkout button')!.click();
    const retry = restored.http.expectOne('/api/orders');
    expect(retry.request.body).toEqual(first.request.body);
    retry.flush({
      orderId: 'receipt-42', createdAt: '2026-01-01T00:00:00Z', currency: 'USD',
      subtotalCents: 1790, totalCents: 1790,
      items: [{ productId: pen.id, productName: 'Saved pen', quantity: 2,
        unitPriceCents: 895, lineTotalCents: 1790 }],
    });
    restored.fixture.detectChanges();
    expect(restored.root.textContent).toContain('receipt-42');
    expect(restored.root.textContent).toContain('Saved pen');
    expect(restored.root.textContent).toContain('$17.90');
    expect(restored.root.querySelector('.count')?.textContent).toBe('0');
    expect(JSON.parse(localStorage.getItem('lineate.cart.v1')!)).toEqual([]);
  });

  it('keeps the cart and requires a fresh review after a conflict', async () => {
    const items = [{ productId: pen.id, quantity: 2, expectedUnitPriceCents: 895 }];
    localStorage.setItem('lineate.cart.v1', JSON.stringify(items));
    const { fixture, root, http } = await checkout();
    http.expectOne('/api/products').flush([pen]);
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('app-checkout button')!.click();
    http.expectOne('/api/orders').flush({ code: 'CART_CHANGED' }, { status: 409, statusText: 'Conflict' });
    http.expectOne('/api/products').flush([{ ...pen, stock: 1 }]);
    fixture.detectChanges();
    expect(root.textContent).toContain('Only 1 left');
    expect(root.querySelector('app-checkout')).toBeNull();
    expect(JSON.parse(localStorage.getItem('lineate.cart.v1')!)).toEqual(items);
  });
});
