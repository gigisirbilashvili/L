import type { Prisma } from '../src/generated/prisma/client';

const products = [
  {
    id: '5e492212-9969-46e6-8bb0-dc233df4c5df',
    name: 'Stoneware Mug',
    description: 'A 350 ml stoneware mug with a speckled glaze and a wide handle.',
    imageUrl: '/images/products/stoneware-mug.webp',
    unitPriceCents: 1250,
    stock: 12,
  },
  {
    id: '110c5121-868e-404b-9cb8-4d909142268a',
    name: 'Pocket Notebook',
    description: 'A clothbound A6 notebook with 96 dotted pages.',
    imageUrl: '/images/products/pocket-notebook.webp',
    unitPriceCents: 895,
    stock: 20,
  },
  {
    id: '70865dce-a1d0-4650-bd58-125e685c78a8',
    name: 'Oak Desk Tray',
    description: 'A shallow solid oak tray for pens, keys, and small accessories.',
    imageUrl: '/images/products/oak-desk-tray.webp',
    unitPriceCents: 2400,
    stock: 1,
  },
  {
    id: '1e4fd8fc-2840-4010-8711-b5f9d0f1d115',
    name: 'Canvas Tote',
    description: 'A heavy cotton tote with long straps and an inside pocket.',
    imageUrl: '/images/products/canvas-tote.webp',
    unitPriceCents: 1850,
    stock: 0,
  },
  {
    id: 'a703ec25-46e5-47d8-a375-ece80ffb7d28',
    name: 'Brass Ballpoint Pen',
    description: 'A refillable brass pen with a fine black ink cartridge.',
    imageUrl: '/images/products/brass-ballpoint-pen.webp',
    unitPriceCents: 2200,
    stock: 3,
  },
  {
    id: '45cfd253-38c6-4eee-a49b-11dfba9f6e21',
    name: 'Felt Desk Mat',
    description: 'A charcoal felt mat with a cork backing, 70 cm by 35 cm.',
    imageUrl: '/images/products/felt-desk-mat.webp',
    unitPriceCents: 3499,
    stock: 8,
  },
] satisfies Prisma.ProductCreateManyInput[];

export function seedProducts(client: Prisma.TransactionClient) {
  return client.product.createMany({ data: products, skipDuplicates: true });
}
