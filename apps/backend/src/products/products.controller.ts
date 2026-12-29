import { Controller, Get } from '@nestjs/common';
import type { CatalogProduct } from '@lineate/contracts';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  findAll(): Promise<CatalogProduct[]> {
    return this.products.findAll();
  }
}
