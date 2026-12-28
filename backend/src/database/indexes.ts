import 'dotenv/config';
import { Connection, createConnection } from 'mongoose';
import { databaseUrl } from '../config/environment';
import { ensureIndexes } from './documents';

// Driver messages and stacks can contain connection details. Only log known identifiers.
export function safeFailure(stage: string, error: unknown) {
  const type =
    error instanceof Error && /^(Mongo(ose)?[A-Za-z]*Error|TypeError|Error)$/.test(error.name)
      ? error.name
      : 'Error';
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  const known = [
    'MISSING_DB',
    'PASSWORD_PLACEHOLDER',
    'ENOTFOUND',
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEOUT',
    'ETIMEDOUT',
    'EAI_AGAIN',
    'ESERVFAIL',
    'CERT_HAS_EXPIRED',
    'ERR_TLS_CERT_ALTNAME_INVALID',
  ];
  const safeCode =
    Number.isInteger(code) || (typeof code === 'string' && known.includes(code)) ? code : 'unknown';
  return `MongoDB index initialization failed stage=${stage} type=${type} code=${safeCode}`;
}

async function main() {
  let stage = 'configuration';
  let c: Connection | undefined;
  try {
    const uri = databaseUrl(process.env.MONGO_URL, 'MONGO_URL');
    stage = 'connect';
    c = await createConnection(uri).asPromise();
    await ensureIndexes(c, (step) => {
      stage = step;
    });
    console.log('MongoDB indexes verified');
  } catch (error) {
    console.error(safeFailure(stage, error));
    process.exitCode = 1;
  } finally {
    await c?.close();
  }
}
if (require.main === module)
  main().catch((error) => {
    console.error(safeFailure('close', error));
    process.exitCode = 1;
  });
