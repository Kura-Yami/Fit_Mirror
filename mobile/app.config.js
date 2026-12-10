const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');

function publicSupabaseKey(key) {
  if (key?.startsWith('sb_publishable_')) return key;
  try {
    const claims = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8'));
    return claims.role === 'anon' ? key : undefined;
  } catch {
    return undefined;
  }
}

module.exports = ({ config }) => {
  const webEnvPath = path.join(__dirname, '../.env');
  const webEnv = fs.existsSync(webEnvPath) ? parseEnv(fs.readFileSync(webEnvPath, 'utf8')) : {};
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL || webEnv.VITE_SUPABASE_URL;
  const key = publicSupabaseKey(process.env.EXPO_PUBLIC_SUPABASE_KEY || webEnv.VITE_SUPABASE_ANON_KEY);

  return {
    ...config,
    extra: { ...config.extra, ...(url?.startsWith('https://') && key ? { supabaseUrl: url, supabaseKey: key } : {}) },
  };
};
