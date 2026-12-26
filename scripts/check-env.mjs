import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];
const warnings = [];
const ok = [];

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function walkSourceFiles(relDir, out = []) {
  const absDir = path.join(ROOT, relDir);
  if (!fs.existsSync(absDir)) return out;
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const rel = path.join(relDir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(rel, out);
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      out.push(rel);
    }
  }
  return out;
}

const envExamplePath = path.join(ROOT, '.env.example');
if (!fs.existsSync(envExamplePath)) {
  errors.push('Missing .env.example at repository root.');
} else {
  const envExample = readText('.env.example');
  const secretPatterns = [
    { label: 'Google API key literal', regex: /AIza[0-9A-Za-z_-]{10,}/ },
    { label: 'OpenAI/generic sk- key literal', regex: /\bsk-[0-9A-Za-z_-]{16,}/ },
    { label: 'GitHub PAT literal', regex: /\bghp_[0-9A-Za-z]{20,}/ },
  ];
  for (const { label, regex } of secretPatterns) {
    if (regex.test(envExample)) {
      errors.push(`.env.example contains forbidden ${label}.`);
    }
  }
  if (!/^VITE_FIREBASE_API_KEY=/m.test(envExample)) {
    errors.push('.env.example must declare VITE_FIREBASE_API_KEY=.');
  }
  if (/^VITE_(GEMINI_API_KEY|OPENAI_API_KEY|UPSTASH_REDIS_REST_TOKEN|QENGINE_API_KEY_PEPPER|QENGINE_AGENT_API_KEY|QENGINE_SESSION_SECRET)=/m.test(envExample)) {
    errors.push('.env.example exposes a server-only secret with a VITE_ prefix.');
  }

  const viteEnvDts = fs.existsSync(path.join(ROOT, 'src/vite-env.d.ts'))
    ? readText('src/vite-env.d.ts')
    : '';
  const dockerfile = fs.existsSync(path.join(ROOT, 'Dockerfile'))
    ? readText('Dockerfile')
    : '';

  const discoveredViteVars = new Set();
  for (const rel of walkSourceFiles('src')) {
    const content = readText(rel);
    for (const match of content.matchAll(/\bVITE_[A-Z0-9_]+\b/g)) {
      const name = match[0];
      // Skip prefix template tokens like `VITE_FIREBASE_`
      if (!name.endsWith('_')) discoveredViteVars.add(name);
    }
  }

  for (const name of [...discoveredViteVars].sort()) {
    if (!new RegExp(`^${name}=`, 'm').test(envExample)) {
      errors.push(`Client env var ${name} is used in src/ but missing from .env.example.`);
    }
    if (!viteEnvDts.includes(name)) {
      errors.push(`Client env var ${name} is used in src/ but missing from src/vite-env.d.ts.`);
    }
    if (!dockerfile.includes(`ARG ${name}`)) {
      warnings.push(`Client env var ${name} is missing ARG ${name} in Dockerfile.`);
    }
  }

  const forbiddenClientSecrets = [
    'GEMINI_API_KEY',
    'OPENAI_API_KEY',
    'UPSTASH_REDIS_REST_TOKEN',
    'QENGINE_API_KEY_PEPPER',
    'QENGINE_AGENT_API_KEY',
    'QENGINE_SESSION_SECRET',
  ];
  for (const rel of walkSourceFiles('src')) {
    const content = readText(rel);
    for (const secret of forbiddenClientSecrets) {
      if (content.includes(`VITE_${secret}`)) {
        errors.push(`Forbidden browser secret reference VITE_${secret} found in ${rel}.`);
      }
    }
  }

  ok.push(`Verified ${discoveredViteVars.size} VITE_* variables across src/, .env.example, src/vite-env.d.ts, and Dockerfile.`);
}

const appletConfigPath = path.join(ROOT, 'firebase-applet-config.json');
let appletDbConfigured = false;
if (fs.existsSync(appletConfigPath)) {
  try {
    const parsed = JSON.parse(readText('firebase-applet-config.json'));
    const hasCore = Boolean(parsed.projectId && parsed.appId && parsed.apiKey && parsed.authDomain);
    appletDbConfigured = Boolean(parsed.firestoreDatabaseId);
    if (!hasCore) {
      warnings.push('firebase-applet-config.json is present but missing core Firebase web keys.');
    } else {
      ok.push(`Local AI Studio firebase-applet-config.json detected (projectId: ${parsed.projectId}, named DB: ${appletDbConfigured ? 'yes' : 'no'}).`);
    }
  } catch {
    warnings.push('firebase-applet-config.json exists but could not be parsed as JSON.');
  }
} else {
  ok.push('No local firebase-applet-config.json (expected in GitHub/CI deployments using explicit VITE_FIREBASE_*).');
}

const localDotEnv = {};
const dotEnvPath = path.join(ROOT, '.env');
if (fs.existsSync(dotEnvPath)) {
  for (const rawLine of readText('.env').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const k = line.slice(0, eqIdx).trim();
    const v = line.slice(eqIdx + 1).trim();
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) {
      localDotEnv[k] = v;
    }
  }
  const hasNamedDb = Boolean(
    appletDbConfigured || localDotEnv.VITE_FIREBASE_DATABASE_ID || process.env.VITE_FIREBASE_DATABASE_ID?.trim()
  );
  if (hasNamedDb) {
    ok.push('Named Enterprise Firestore database ID is configured (via .env or firebase-applet-config.json).');
  } else {
    warnings.push('VITE_FIREBASE_DATABASE_ID is not set; Firestore will default to (default).');
  }
  const secretKeysToCheck = [
    'GEMINI_API_KEY',
    'QENGINE_API_KEY_PEPPER',
    'QENGINE_AGENT_API_KEY',
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
  ];
  const pendingSecrets = secretKeysToCheck.filter(
    (k) => !process.env[k]?.trim() && !localDotEnv[k]
  );
  if (pendingSecrets.length === 0) {
    ok.push('All secret keys are configured.');
  } else {
    ok.push(`Local .env pre-filled cleanly. Secret keys left for you to set: ${pendingSecrets.join(', ')}.`);
  }
} else {
  warnings.push('No local .env file found; copy .env.example to .env for local overrides.');
}

const hasRedisUrl = Boolean(process.env.UPSTASH_REDIS_REST_URL?.trim() || localDotEnv.UPSTASH_REDIS_REST_URL);
const hasRedisToken = Boolean(process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || localDotEnv.UPSTASH_REDIS_REST_TOKEN);
if (hasRedisUrl !== hasRedisToken) {
  errors.push('UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be configured together.');
} else if (hasRedisUrl && hasRedisToken) {
  ok.push('Upstash Redis shared rate limiting credentials are paired.');
} else {
  warnings.push('Upstash Redis shared rate limiting is not configured yet (per-instance memory limiter active).');
}

for (const line of ok) console.log(`[OK] ${line}`);
for (const line of warnings) console.warn(`[WARN] ${line}`);
for (const line of errors) console.error(`[ERROR] ${line}`);

if (errors.length > 0) {
  process.exit(1);
}
console.log('Environment audit passed.');
