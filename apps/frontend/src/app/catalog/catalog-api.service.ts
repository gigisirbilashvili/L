import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { CatalogProduct } from '@lineate/contracts';

@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly http = inject(HttpClient);

  getProducts() {
    return this.http.get<CatalogProduct[]>('/api/products');
  }
}
