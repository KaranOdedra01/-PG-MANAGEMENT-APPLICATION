import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateProofImage, MAX_PROOF_BYTES } from '../src/utils/storage.js';
import { loadBackup } from '../backup-windows.js';
import Outbox from '../src/models/Outbox.js';
import Invoice from '../src/models/Invoice.js';
import Complaint from '../src/models/Complaint.js';
import Tenant from '../src/models/Tenant.js';
import Expense from '../src/models/Expense.js';
import Visitor from '../src/models/Visitor.js';
import Notification from '../src/models/Notification.js';
import User from '../src/models/User.js';
import Room from '../src/models/Room.js';
import { MessMenu, MealSubscription } from '../src/models/Mess.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

function hasIndexKey(model, expectedKey) {
  const expected = JSON.stringify(expectedKey);
  return model.schema.indexes().some(([key]) => JSON.stringify(key) === expected);
}

describe('Phase 4 Hardening, Storage, Indexes & Manifest Parity', () => {
  it('keeps root package.json and server/package.json runtime dependencies aligned', () => {
    const rootPkg = JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8'));
    const serverPkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
    for (const [dep, version] of Object.entries(serverPkg.dependencies)) {
      assert.equal(
        rootPkg.dependencies[dep],
        version,
        `Version mismatch for ${dep}: root=${rootPkg.dependencies[dep]} server=${version}`
      );
    }
  });

  it('validates real PNG, JPEG, and WebP magic bytes in strict mode', () => {
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1]);
    const jpgBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
    const webpBytes = Buffer.concat([
      Buffer.from('RIFF', 'ascii'),
      Buffer.from([0x10, 0, 0, 0]),
      Buffer.from('WEBP', 'ascii'),
      Buffer.from([0x56, 0x50, 0x38, 0x20]),
    ]);

    assert.equal(
      validateProofImage(`data:image/png;base64,${pngBytes.toString('base64')}`, { strict: true }).format,
      'png'
    );
    assert.equal(
      validateProofImage(`data:image/jpeg;base64,${jpgBytes.toString('base64')}`, { strict: true }).format,
      'jpeg'
    );
    assert.equal(
      validateProofImage(`data:image/webp;base64,${webpBytes.toString('base64')}`, { strict: true }).format,
      'webp'
    );
    assert.equal(validateProofImage('https://example.com/receipt.png', { strict: true }).kind, 'url');
  });

  it('rejects spoofed HTML, mismatched image headers, javascript URIs, and oversized uploads', () => {
    const htmlPayload = Buffer.from('<script>alert(1)</script>').toString('base64');
    assert.throws(
      () => validateProofImage(`data:image/png;base64,${htmlPayload}`, { strict: true }),
      /does not match/i
    );

    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    assert.throws(
      () => validateProofImage(`data:image/jpeg;base64,${pngBytes.toString('base64')}`, { strict: true }),
      /does not match/i
    );

    assert.throws(() => validateProofImage('javascript:alert(1)', { strict: true }), /valid HTTPS/i);
    assert.throws(() => validateProofImage('', { strict: true }), /required/i);

    const tooBig = Buffer.alloc(MAX_PROOF_BYTES + 16, 0).toString('base64');
    assert.throws(
      () => validateProofImage(`data:image/png;base64,${tooBig}`, { strict: true }),
      /4 MB/i
    );
  });

  it('rejects invalid backup paths and non-.dpapi extensions', () => {
    assert.throws(() => loadBackup(''), /BACKUP_PATH_REQUIRED/);
    assert.throws(() => loadBackup('C:\\tmp\\evil.json'), /BACKUP_EXTENSION_INVALID/);
  });

  it('defines durable Outbox fields and compound indexes across hot models', () => {
    assert.ok(Outbox.schema.path('status'));
    assert.ok(Outbox.schema.path('attempts'));
    assert.ok(Outbox.schema.path('nextAttemptAt'));
    assert.ok(Outbox.schema.path('lockedUntil'));
    assert.ok(Outbox.schema.path('lastError'));

    assert.ok(hasIndexKey(Outbox, { status: 1, nextAttemptAt: 1, lockedUntil: 1 }));
    assert.ok(hasIndexKey(Invoice, { pgId: 1, tenantId: 1, dueDate: -1 }));
    assert.ok(hasIndexKey(Invoice, { pgId: 1, status: 1, dueDate: 1 }));
    assert.ok(hasIndexKey(Invoice, { pgId: 1, period: 1, status: 1 }));
    assert.ok(hasIndexKey(Complaint, { pgId: 1, archivedAt: 1, status: 1, priorityRank: -1, createdAt: -1 }));
    assert.ok(hasIndexKey(Complaint, { pgId: 1, assignedStaffId: 1, status: 1, priorityRank: -1 }));
    assert.ok(hasIndexKey(Tenant, { pgId: 1, isActive: 1, status: 1, createdAt: -1 }));
    assert.ok(hasIndexKey(Tenant, { pgId: 1, roomId: 1, isActive: 1, status: 1 }));
    assert.ok(hasIndexKey(Expense, { pgId: 1, date: -1, category: 1 }));
    assert.ok(hasIndexKey(Visitor, { pgId: 1, archivedAt: 1, status: 1, entryTime: -1 }));
    assert.ok(hasIndexKey(Notification, { pgId: 1, recipient: 1, isRead: 1, createdAt: -1 }));
    assert.ok(hasIndexKey(User, { pgId: 1, email: 1 }));
    assert.ok(hasIndexKey(Room, { pgId: 1, roomNumber: 1 }));
    assert.ok(hasIndexKey(MessMenu, { pgId: 1, day: 1 }));
  });

  it('avoids redundant index:true declarations on unique fields and uses per-PG compound uniqueness', () => {
    assert.equal(User.schema.path('memberId').options.index, undefined);
    assert.equal(Invoice.schema.path('invoiceNumber').options.index, undefined);
    assert.equal(Complaint.schema.path('ticketNumber').options.index, undefined);
    assert.equal(MealSubscription.schema.path('userId').options.index, undefined);
  });
});
