import { PrismaService } from '../src/prisma/prisma.service';
import { seedProducts } from './products';

async function seed() {
  const prisma = new PrismaService();
  try {
    const { count } = await seedProducts(prisma);
    console.log(`Inserted ${count} missing products.`);
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
