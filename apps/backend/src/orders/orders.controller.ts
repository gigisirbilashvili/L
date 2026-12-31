import { Body, Controller, Post, Res } from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import type { OrderReceipt } from '@lineate/contracts';
import { parseOrder } from './parse-order';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  async create(@Body() body: unknown, @Res({ passthrough: true }) response: ServerResponse): Promise<OrderReceipt> {
    const { receipt, replayed } = await this.orders.place(parseOrder(body));
    response.statusCode = replayed ? 200 : 201;
    return receipt;
  }
}
