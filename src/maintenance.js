import { HttpError } from './validation.js';

// One Node process serves this application. Ordinary mutations can run together;
// a reset waits for them to finish, then holds new mutations until it commits.
let active = 0, barrier = null, releaseBarrier, drained;
export async function runMutation(task) {
  while (barrier) await barrier;
  active++;
  try { return await task(); }
  finally { active--; if (!active && drained) { drained(); drained = null; } }
}
export async function runReset(task) {
  if (barrier) throw new HttpError(409, 'A reset is already running. Please wait.');
  barrier = new Promise(resolve => { releaseBarrier = resolve; });
  try {
    if (active) await new Promise(resolve => { drained = resolve; });
    return await task();
  } finally {
    const release = releaseBarrier;
    barrier = null; releaseBarrier = null; release();
  }
}
