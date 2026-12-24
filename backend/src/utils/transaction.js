import mongoose from 'mongoose';

/**
 * Checks whether the active Mongoose connection supports multi-document
 * transactions (replica sets such as MongoDB Atlas M0+ or mongos).
 */
export function supportsTransactions() {
  try {
    const client = mongoose.connection?.getClient?.();
    const topologyType = client?.topology?.description?.type;
    return (
      topologyType === 'ReplicaSetWithPrimary' ||
      topologyType === 'Sharded'
    );
  } catch {
    return false;
  }
}

/**
 * Executes `work(session)` inside a MongoDB transaction when supported.
 * Falls back to `work(null)` on standalone MongoDB or unit-test environments
 * where transactions are unavailable.
 */
export async function runWithOptionalTransaction(work) {
  if (!supportsTransactions()) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export function withSession(session, options = {}) {
  return session ? { ...options, session } : options;
}
