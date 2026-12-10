import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { config } from './config';
import { StoreRepository } from './data/storeRepository';
import { EnergySimulator } from './simulator/energySimulator';
import { createWsServer } from './websocket/wsServer';
import { createApiRouter } from './routes/api';

const app = express();

app.use(
  cors({
    origin: config.corsOrigins,
  })
);
app.use(express.json());

const repo = new StoreRepository();
const simulator = new EnergySimulator(repo);

app.use('/api/v1', createApiRouter(repo, simulator));

// Global JSON error handler (handles malformed JSON bodies & unexpected errors)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status = typeof (err as { status?: number })?.status === 'number'
    ? (err as { status: number }).status
    : 500;
  const message = err instanceof Error ? err.message : 'Internal server error';
  res.status(status).json({ error: message });
});

const httpServer = app.listen(config.port, () => {
  console.log(`🚀 Unified SmartGrid API  →  http://localhost:${config.port}/api/v1`);
});

const wss = createWsServer(simulator, repo, httpServer);
simulator.start();

const shutdown = () => {
  simulator.stop();
  wss.close();
  httpServer.close(() => process.exit(0));
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
