import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { serialize, deserialize } from 'node:v8';
import { gzipSync, gunzipSync } from 'node:zlib';
import mongoose from 'mongoose';
import { config } from './src/config/env.js';

const { MongoClient } = mongoose.mongo;

const MAX_DPAPI_BYTES = 80 * 1024 * 1024; // 80 MB ceiling before PowerShell base64 pipe
const MAX_DECOMPRESSED_BYTES = 256 * 1024 * 1024;

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function validateBackupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('BACKUP_SCHEMA_INVALID');
  }
  if (payload.version !== 1 && payload.version !== 2) {
    throw new Error('BACKUP_VERSION');
  }
  if (typeof payload.database !== 'string' || !payload.database.trim()) {
    throw new Error('BACKUP_SCHEMA_INVALID');
  }
  if (!Array.isArray(payload.data) || payload.data.length === 0) {
    throw new Error('BACKUP_SCHEMA_INVALID');
  }
  for (const col of payload.data) {
    if (
      !col ||
      typeof col.name !== 'string' ||
      !col.name.trim() ||
      col.name.startsWith('system.') ||
      col.name.includes('\0') ||
      col.name.includes('$')
    ) {
      throw new Error('BACKUP_COLLECTION_INVALID');
    }
    if (!Array.isArray(col.documents) || !Array.isArray(col.indexes)) {
      throw new Error('BACKUP_SCHEMA_INVALID');
    }
    for (const doc of col.documents) {
      if (!Buffer.isBuffer(doc) && !(doc instanceof Uint8Array)) {
        throw new Error('BACKUP_DOCUMENT_INVALID');
      }
    }
  }
  return payload;
}

export async function snapshot(db) {
  const data = [];
  const read = (name) => db.collection(name).find({}, { raw: true }).sort({ _id: 1 }).toArray();
  for (const { name, type, options } of await db.listCollections().toArray()) {
    if (type !== 'collection' || name.startsWith('system.') || Object.keys(options).length) {
      throw new Error('UNSUPPORTED_COLLECTION');
    }
    data.push({ name, documents: await read(name), indexes: await db.collection(name).indexes() });
  }
  for (const item of data) {
    const again = await read(item.name);
    if (again.length !== item.documents.length || again.some((b, i) => !b.equals(item.documents[i]))) {
      throw new Error('WRITES_DURING_BACKUP');
    }
  }
  return data;
}

// Scope the encrypted file to the current Windows account. Data travels over local pipes only.
function dpapi(bytes, decrypt) {
  if (!Buffer.isBuffer(bytes) || !bytes.length) throw new Error('BACKUP_EMPTY');
  if (bytes.length > MAX_DPAPI_BYTES) {
    throw new Error('BACKUP_TOO_LARGE: Use mongodump --archive --gzip for databases exceeding 80 MB');
  }
  const method = decrypt ? 'Unprotect' : 'Protect';
  const script = [
    "$ErrorActionPreference='Stop'",
    'Add-Type -AssemblyName System.Security',
    '$b=[Convert]::FromBase64String([Console]::In.ReadToEnd())',
    '$r=[System.Security.Cryptography.ProtectedData]::' +
      method +
      '($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser)',
    '[Console]::Out.Write([Convert]::ToBase64String($r))',
  ].join(';');
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    windowsHide: true,
    input: bytes.toString('base64'),
    maxBuffer: 128 * 1024 * 1024,
  });
  if (result.status !== 0 || !result.stdout.length) throw new Error('DPAPI_FAILED');
  return Buffer.from(result.stdout.toString(), 'base64');
}

export function loadBackup(path) {
  if (typeof path !== 'string' || !path.trim()) throw new Error('BACKUP_PATH_REQUIRED');
  if (extname(path).toLowerCase() !== '.dpapi') throw new Error('BACKUP_EXTENSION_INVALID');
  const stats = statSync(path);
  if (!stats.isFile() || stats.size === 0) throw new Error('BACKUP_FILE_INVALID');
  if (stats.size > MAX_DPAPI_BYTES) throw new Error('BACKUP_TOO_LARGE');

  const decrypted = dpapi(readFileSync(path), true);
  const envelope = deserialize(decrypted);

  // Backward compatible with legacy uncompressed v1 backups
  if (envelope && envelope.version === 1) {
    return validateBackupPayload(envelope);
  }

  // v2 envelope: gzip-compressed serialized payload + SHA-256 checksum
  if (envelope && envelope.version === 2) {
    if (!Buffer.isBuffer(envelope.gzip) && !(envelope.gzip instanceof Uint8Array)) {
      throw new Error('BACKUP_SCHEMA_INVALID');
    }
    const raw = gunzipSync(envelope.gzip, { maxOutputLength: MAX_DECOMPRESSED_BYTES });
    if (typeof envelope.sha256 !== 'string' || sha256Hex(raw) !== envelope.sha256) {
      throw new Error('BACKUP_CHECKSUM_MISMATCH');
    }
    return validateBackupPayload(deserialize(raw));
  }

  throw new Error('BACKUP_VERSION');
}

export async function backup() {
  if (!process.env.LOCALAPPDATA || process.platform !== 'win32') throw new Error('WINDOWS_REQUIRED');
  const client = await MongoClient.connect(config.mongoUri, { serverSelectionTimeoutMS: 6000 });
  try {
    const db = client.db();
    const data = await snapshot(db);
    if (!data.length) throw new Error('EMPTY_DATABASE');
    const dir = join(process.env.LOCALAPPDATA, 'PGManagement', 'Backups');
    mkdirSync(dir, { recursive: true });
    const path = join(dir, 'pg-' + Date.now() + '.dpapi');
    const inner = serialize({ version: 2, database: db.databaseName, createdAt: new Date().toISOString(), data });
    const envelope = serialize({ version: 2, sha256: sha256Hex(inner), gzip: gzipSync(inner) });
    if (envelope.length > MAX_DPAPI_BYTES) {
      throw new Error('BACKUP_TOO_LARGE: Use mongodump --archive --gzip for databases exceeding 80 MB');
    }
    writeFileSync(path, dpapi(envelope, false), { flag: 'wx' });
    if (!dpapi(readFileSync(path), true).equals(envelope)) throw new Error('BACKUP_VERIFY_FAILED');
    return path;
  } finally {
    await client.close();
  }
}
