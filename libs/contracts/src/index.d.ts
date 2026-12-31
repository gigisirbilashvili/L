export interface HealthResponse {
  status: 'ok';
}

export interface OrderSelection {
  productId: string;
  quantity: number;
  expectedUnitPriceCents: number;
}

export interface CreateOrderRequest {
  checkoutKey: string;
  items: OrderSelection[];
}

export interface OrderReceipt {
  orderId: string;
  createdAt: string;
  currency: string;
  subtotalCents: number;
  totalCents: number;
  items: {
    productId: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }[];
}

export interface CatalogProduct {
  id: string;
  name: string;
  imageUrl: string;
  unitPriceCents: number;
  stock: number;
}
