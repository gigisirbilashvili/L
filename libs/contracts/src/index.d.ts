export interface HealthResponse {
  status: 'ok';
}

export interface CatalogProduct {
  id: string;
  name: string;
  imageUrl: string;
  unitPriceCents: number;
  stock: number;
}
