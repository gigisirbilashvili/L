import { TestBed } from '@angular/core/testing';
import { ProductCardComponent } from './product-card.component';

describe('ProductCardComponent', () => {
  function render(stock: number) {
    const fixture = TestBed.createComponent(ProductCardComponent);
    fixture.componentRef.setInput('product', {
      id: 'pen', name: 'Pen', imageUrl: '/pen.webp', unitPriceCents: 895, stock,
    });
    fixture.componentRef.setInput('quantity', 0);
    const added = jest.fn();
    fixture.componentInstance.add.subscribe(added);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    return { root, button: root.querySelector('button')!, added };
  }

  it('formats cents, displays stock and emits the add action', () => {
    const { root, button, added } = render(5);
    expect(root.textContent).toContain('$8.95');
    expect(root.textContent).toContain('5 in stock');
    expect(root.querySelector('img')?.getAttribute('src')).toBe('/pen.webp');
    button.click();
    expect(added).toHaveBeenCalledTimes(1);
  });

  it('disables adding a sold-out product', () => {
    const { button, added } = render(0);
    expect(button.disabled).toBe(true);
    button.click();
    expect(added).not.toHaveBeenCalled();
  });
});
