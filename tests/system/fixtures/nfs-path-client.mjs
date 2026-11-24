import assert from 'node:assert/strict';
import console from 'node:console';
import process from 'node:process';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { runAdmin } from '../../../apps/server/dist/cli.js';
import { main } from '../../../apps/server/dist/server.js';
import {
  closeApp, createSnapshot, EntryService, IdentityService, migrateDatabase,
  openDatabase, parseDatabaseConfig, restoreSnapshot,
} from '../../../apps/server/dist/index.js';

const phase = process.argv[2];
assert.ok(['initial', 'missing', 'writable', 'remounted'].includes(phase));
const nfsPath = '/mnt/nfs-path';
const directory = '/fixture/nfs-path';
const environment = {
  FILEHUB_STATE_DIR: directory + '/state',
  FILEHUB_PORT: '0',
  FILEHUB_LOG_LEVEL: 'silent',
};
const password = 'Synthetic-NFS-path-password-2026!';
process.setgroups([]);
process.setgid(1000);
process.setuid(1000);
const config = parseDatabaseConfig(environment);
if (phase === 'initial') {
  migrateDatabase(config);
  await mkdir(directory + '/local');
  await mkdir(directory + '/deployment');
  await writeFile(directory + '/local/batch.log', 'local canary');
  const database = openDatabase(config);
  try {
    const identity = new IdentityService(database);
    const entries = new EntryService(database);
    await identity.bootstrap('admin', password);
    await identity.createUser('reader', password);
    const external = await entries.register('external', 'NFS fixture', nfsPath);
    const local = await entries.register('managed', 'Local fixture', directory + '/local');
    await entries.grant('reader', external.id, '', false);
    await entries.grant('reader', local.id, '', true);
  } finally { database.close(); }
}
const db = openDatabase(config);
const entriesBefore = db.sqlite.prepare('SELECT * FROM entries ORDER BY id').all();
const grantsBefore = db.sqlite.prepare('SELECT * FROM grants ORDER BY entry_id').all();
db.close();
const external = entriesBefore.find(entry => entry.kind === 'external');
const local = entriesBefore.find(entry => entry.kind === 'managed');
assert.ok(external && local);
if (phase === 'initial') {
  assert.equal(external.read_only_nfs, 0);
  await assert.rejects(runAdmin(['entry-nfs-readonly', local.id], environment), { code: 'FORBIDDEN' });
  await runAdmin(['entry-nfs-readonly', external.id], environment);
}
if (phase === 'remounted') {
  const observed = await stat(nfsPath, { bigint: true });
  assert.notEqual(String(observed.dev), external.root_device);
}
await assert.rejects(runAdmin(['entry-write', external.id, 'on'], environment), { code: 'FORBIDDEN' });
const running = await main(environment);
try {
  const login = await globalThis.fetch(running.address + '/api/session', {
    method: 'POST', headers: { origin: running.address, 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'reader', password }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);
  const get = (path) => globalThis.fetch(running.address + path, { headers: { cookie }, signal: globalThis.AbortSignal.timeout(8000) });
  const catalog = await get('/api/entries');
  assert.equal(catalog.status, 200);
  const entry = (await catalog.json()).entries.find(item => item.id === external.id);
  assert.equal(entry.readOnly, true);
  assert.deepEqual(entry.scopes, [{ path: '', canDownload: false }]);
  const listing = await get(`/api/entries/${external.id}/files`);
  if (phase === 'initial' || phase === 'remounted') {
    assert.equal(listing.status, 200);
    assert.ok((await listing.json()).items.some(item => item.name === 'source.bin'));
  } else {
    assert.equal(listing.status, 503);
    assert.equal((await listing.json()).code, 'SERVICE_UNAVAILABLE');
  }
  assert.equal((await get(`/api/entries/${external.id}/download?path=source.bin`)).status, 403);
  const localResponse = await get(`/api/entries/${local.id}/files`);
  assert.equal(localResponse.status, 200);
  assert.ok((await localResponse.json()).items.some(item => item.name === 'batch.log'));
} finally { await closeApp(running.app, 5000); }
const after = openDatabase(config);
try {
  assert.deepEqual(after.sqlite.prepare('SELECT * FROM entries ORDER BY id').all(),
    entriesBefore.map(entry => entry.id === external.id ? { ...entry, read_only_nfs: 1 } : entry));
  assert.deepEqual(after.sqlite.prepare('SELECT * FROM grants ORDER BY entry_id').all(), grantsBefore);
} finally { after.close(); }

if (phase === 'remounted') {
  const snapshot = directory + '/snapshot';
  const restored = directory + '/restored';
  await createSnapshot(config, snapshot, directory + '/deployment', { quiesced: true });
  await restoreSnapshot(snapshot, restored, { quiesced: true });
  const restoredDb = openDatabase({ ...config, stateDirectory: restored + '/state' });
  try {
    const row = restoredDb.sqlite.prepare('SELECT kind, writable, read_only_nfs FROM entries WHERE id=?').get(external.id);
    assert.deepEqual(row, { kind: 'external', writable: 0, read_only_nfs: 0 });
    assert.deepEqual(restoredDb.sqlite.prepare('SELECT * FROM grants ORDER BY entry_id').all(), grantsBefore);
  } finally { restoredDb.close(); }
}

console.log(JSON.stringify({ token: process.env.FILEHUB_NFS_TEST_TOKEN, event: 'nfs-path', phase }));
