import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PORT = process.env.PORT || 5000;
const app = createApp();

async function startServer() {
  await connectDatabase();

  app.listen(PORT, () => {
    console.log(`HostelSplit backend running at http://localhost:${PORT}`);
  });
}

startServer();
