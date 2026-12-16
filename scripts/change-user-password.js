/**
 * Cambia la contraseña de acceso de un usuario (la del login).
 * Usa el mismo hash bcrypt (10 rondas) que UsersService.
 *
 * Uso:
 *   npm run change-password -- correo@ejemplo.com nuevaClave
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { Client } = require('pg');

const SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 6;

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const text = fs.readFileSync(filePath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separator = trimmed.indexOf('=');
    if (separator === -1) {
      continue;
    }

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function usage() {
  console.error('Uso: npm run change-password -- <correo> <nueva-contraseña>');
  console.error('La contraseña debe tener al menos 6 caracteres.');
}

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const password = process.argv[3]?.trim();

  if (!email || !password) {
    usage();
    process.exitCode = 1;
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('El formato del correo no es válido.');
    process.exitCode = 1;
    return;
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    console.error('La contraseña debe tener al menos 6 caracteres.');
    process.exitCode = 1;
    return;
  }

  loadEnv(path.join(__dirname, '..', '.env'));

  const host = process.env.DB_HOST || 'localhost';
  const useSsl = process.env.DB_SSL === 'true' || host.includes('supabase.com');

  const client = new Client({
    host,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  });

  await client.connect();

  try {
    const existing = await client.query(
      'SELECT id, email FROM users WHERE email = $1',
      [email],
    );

    if (existing.rowCount === 0) {
      console.error(`No existe un usuario con el correo ${email}.`);
      process.exitCode = 1;
      return;
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    await client.query(
      'UPDATE users SET password = $1, updated_at = NOW() WHERE email = $2',
      [hashedPassword, email],
    );

    console.log(`Contraseña actualizada para ${existing.rows[0].email}.`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
