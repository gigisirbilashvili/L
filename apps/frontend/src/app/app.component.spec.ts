import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { CatalogProduct } from '@lineate/contracts';
import { AppComponent } from './app.component';

const pen: CatalogProduct = {
  id: 'pen', name: 'Brass Pen', imageUrl: '/pen.webp', unitPriceCents: 895, stock: 2,
};
const mug = { ...pen, id: 'mug', name: 'Mug', stock: 1 };

describe('AppComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function openCatalog() {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const request = TestBed.inject(HttpTestingController).expectOne({
      method: 'GET', url: '/api/products',
    });
    return { fixture, root, request };
  }

  it('loads the catalog and lets the shopper hide sold-out items', () => {
    const { fixture, root, request } = openCatalog();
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

  it('retries a failed request and distinguishes an empty result', () => {
    const { fixture, root, request } = openCatalog();
    request.flush(null, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    TestBed.inject(HttpTestingController).expectOne('/api/products').flush([]);
    fixture.detectChanges();
    expect(root.textContent).toContain('No products available');
  });

  it('merges additions, limits stock and removes only the selected product', () => {
    const { fixture, root, request } = openCatalog();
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
    expect(root.querySelectorAll('dialog .line')).toHaveLength(2);
    root.querySelector<HTMLButtonElement>('[aria-label="Remove Mug"]')!.click();
    fixture.detectChanges();
    expect(addMug.disabled).toBe(false);
    expect(root.querySelector('.count')?.textContent).toBe('2');
    expect(root.querySelector('dialog')?.textContent).toContain(pen.name);
  });
});
