import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { MetaCoachStore } from './db/store.js';
import { createApiRouter } from './routes/api.js';

const PORT = Number(process.env.PORT || 3002);

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const store = new MetaCoachStore();
app.use('/api', createApiRouter(store));

app.listen(PORT, () => {
  console.log(`[MetaCoach API] Running on http://localhost:${PORT}`);
});
