import request from 'supertest';
import { createApp } from '../src/create-app';

it('serves health under the API prefix', async () => {
  const app = await createApp();
  try {
    await app.init();
    await request(app.getHttpServer()).get('/api/health').expect(200, { status: 'ok' });
  } finally {
    await app.close();
  }
});
