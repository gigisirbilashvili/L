import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { CreateOrderRequest, OrderReceipt } from '@lineate/contracts';

@Injectable({ providedIn: 'root' })
export class OrdersApiService {
  private readonly http = inject(HttpClient);

  place(request: CreateOrderRequest) {
    return this.http.post<OrderReceipt>('/api/orders', request, { timeout: 15000 });
  }
}
