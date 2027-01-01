import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import nextEnv from '@next/env';
const { loadEnvConfig } = nextEnv;
import { legalLaunchBlockers } from '../src/lib/legal/readiness.mjs';
loadEnvConfig(process.cwd(), false, { info() {}, error() {} });
if (process.argv.includes('--if-vercel-production') && process.env.VERCEL_ENV !== 'production') {
  process.exit(0);
}
const config = JSON.parse(readFileSync(new URL('../src/lib/legal/operator.json', import.meta.url), 'utf8'));
const blockers = legalLaunchBlockers(config);
if (config.reviews?.dependencyLicenses === true) {
  const lock = readFileSync(new URL('../package-lock.json', import.meta.url));
  const evidence = readFileSync(new URL('../docs/legal/DEPENDENCY-REVIEW.md', import.meta.url), 'utf8');
  const digest = createHash('sha256').update(lock).digest('hex');
  if (!evidence.includes('Reviewed lock SHA-256 ' + digest)) blockers.push('operator.reviews.dependencyLicenses (lockfile changed)');
}
if (blockers.length) {
  console.error('Legal production readiness FAILED. Missing facts/reviews (no secret values shown):');
  for (const blocker of blockers) console.error(`- ${blocker}`);
  process.exitCode = 1;
} else {
  console.log('Legal configuration check passed. This does not certify legal compliance; retain evidence of each operational review.');
}
