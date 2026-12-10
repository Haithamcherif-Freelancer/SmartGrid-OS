import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import { StoreRepository } from '../data/storeRepository';
import { EnergySimulator } from '../simulator/energySimulator';
import { createApiRouter } from './api';

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const repo = new StoreRepository();
  const simulator = new EnergySimulator(repo);
  const app = express();
  app.use(express.json());
  app.use('/api/v1', createApiRouter(repo, simulator));

  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  try {
    await fn(baseUrl);
  } finally {
    simulator.stop();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

describe('API Router Integration', () => {
  test('GET /health and GET /store return valid payloads', async () => {
    await withServer(async baseUrl => {
      const health = await fetch(`${baseUrl}/health`);
      assert.equal(health.status, 200);
      const hJson = (await health.json()) as { status: string };
      assert.equal(hJson.status, 'ok');

      const store = await fetch(`${baseUrl}/store`);
      assert.equal(store.status, 200);
      const sJson = (await store.json()) as { homes: unknown[] };
      assert.ok(Array.isArray(sJson.homes) && sJson.homes.length >= 1);
    });
  });

  test('POST /p2p/sell rejects non-positive kwhToSell', async () => {
    await withServer(async baseUrl => {
      const res = await fetch(`${baseUrl}/p2p/sell`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kwhToSell: -5 }),
      });
      assert.equal(res.status, 400);
    });
  });
});
