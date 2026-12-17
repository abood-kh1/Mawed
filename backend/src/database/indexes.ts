import 'dotenv/config';
import { createConnection } from 'mongoose';
import { databaseUrl } from '../config/environment';
import { ensureIndexes } from './documents';

async function main() {
  const c = await createConnection(databaseUrl(process.env.MONGO_URL, 'MONGO_URL')).asPromise();
  try {
    await ensureIndexes(c);
    console.log('Verified indexes in', c.name);
  } finally {
    await c.close();
  }
}
main().catch(() => {
  console.error('MongoDB index initialization failed');
  process.exitCode = 1;
});
