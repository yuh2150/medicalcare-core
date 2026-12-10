import mongoose from 'mongoose';
import { provisionIndexes } from '../config/indexes';

async function main(): Promise<void> {
  const uri = process.env.MONGO_URI;
  if (!uri)
    throw new Error(
      'Pass MONGO_URI explicitly; this command does not load a developer .env',
    );
  const connection = await mongoose
    .createConnection(uri, { autoCreate: false, autoIndex: false })
    .asPromise();
  try {
    const apply = process.argv.includes('--apply');
    const pending = await provisionIndexes(connection, apply);
    console.log(
      JSON.stringify({ mode: apply ? 'apply' : 'read-only', pending }),
    );
  } finally {
    await connection.close();
  }
}
void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Index provisioning failed',
  );
  process.exitCode = 1;
});
