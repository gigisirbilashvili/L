import request from 'supertest';
import { createApp } from '../src/create-app';
import { PrismaService } from '../src/prisma/prisma.service';

it('serves health under the API prefix', async () => {
  const app = await createApp();
  const connect = jest.spyOn(app.get(PrismaService), 'onModuleInit').mockResolvedValue();
  try {
    await app.init();
    await request(app.getHttpServer()).get('/api/health').expect(200, { status: 'ok' });
  } finally {
    connect.mockRestore();
    await app.close();
  }
});
