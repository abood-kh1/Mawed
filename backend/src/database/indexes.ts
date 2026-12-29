import 'dotenv/config';
import { Connection, createConnection } from 'mongoose';
import { databaseUrl } from '../config/environment';
import { ensureIndexes } from './documents';

// Only known identifiers are logged; messages, stacks, topology hosts and URIs are not.
const errorTypes = new Set([
  'Error', 'TypeError', 'MongoError', 'MongoServerError', 'MongoNetworkError',
  'MongoNetworkTimeoutError', 'MongoServerSelectionError', 'MongooseServerSelectionError',
  'MongoParseError', 'MongoInvalidArgumentError', 'MongoCompatibilityError',
  'MongoAuthenticationError', 'MongoSystemError', 'MongoTimeoutError',
  'MongoWriteConcernError', 'MongoBulkWriteError',
]);
const knownCodes = new Set([
  'MISSING_DB', 'PASSWORD_PLACEHOLDER', 'ENOTFOUND', 'ENODATA', 'ECONNREFUSED',
  'ECONNRESET', 'ETIMEOUT', 'ETIMEDOUT', 'EAI_AGAIN', 'ESERVFAIL', 'EHOSTUNREACH',
  'ENETUNREACH', 'CERT_HAS_EXPIRED', 'ERR_TLS_CERT_ALTNAME_INVALID',
  'SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'ERR_SSL_WRONG_VERSION_NUMBER', 'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR',
  'ERR_SSL_SSLV3_ALERT_HANDSHAKE_FAILURE', 'ERR_SSL_CERTIFICATE_VERIFY_FAILED',
]);
const stages = new Set(['configuration', 'connect', 'close']);
for (const collection of ['user_preferences', 'notifications', 'activity_logs'])
  for (const operation of ['createIndexes', 'listIndexes', 'verifyIndexes'])
    stages.add(operation + ':' + collection);

function identifier(error: Error) {
  const type = errorTypes.has(error.name) ? error.name : 'Error';
  const code = 'code' in error ? error.code : undefined;
  return {
    type,
    code: Number.isSafeInteger(code) || (typeof code === 'string' && knownCodes.has(code))
      ? String(code)
      : 'unknown',
  };
}

export function safeFailure(stage: string, error: unknown) {
  const primary = error instanceof Error ? identifier(error) : { type: 'Error', code: 'unknown' };
  const queue: unknown[] = [error];
  const seen = new Set<object>();
  const details = new Set<string>();
  let code = primary.code;
  // Mongoose wraps the driver's selection failure in a topology description.
  // Follow only these known fields and inspect server values, never their host keys.
  // A bound and a visited set also prevent cycles or oversized diagnostics.
  for (let i = 0; i < queue.length && i < 40; i++) {
    const value = queue[i];
    if (!value || typeof value !== 'object' || seen.has(value)) continue;
    seen.add(value);
    if (value instanceof Error && value !== error) {
      const cause = identifier(value);
      if (code === 'unknown' && cause.code !== 'unknown') code = cause.code;
      details.add(cause.type + ':' + cause.code);
    }
    const node = value as { cause?: unknown; reason?: unknown; error?: unknown; servers?: unknown };
    queue.push(node.cause, node.reason, node.error);
    if (node.servers instanceof Map) {
      let count = 0;
      for (const server of node.servers.values()) {
        if (count++ >= 12) break;
        queue.push(server);
      }
    }
  }
  const safeStage = stages.has(stage) ? stage : 'unknown';
  const causes = details.size ? ' causes=' + [...details].slice(0, 12).join(',') : '';
  return `MongoDB index initialization failed stage=${safeStage} type=${primary.type} code=${code}${causes}`;
}

async function main() {
  let stage = 'configuration';
  let c: Connection | undefined;
  try {
    const uri = databaseUrl(process.env.MONGO_URL, 'MONGO_URL');
    stage = 'connect';
    c = createConnection(uri);
    await c.asPromise();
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
