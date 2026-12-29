import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasTransport } from '../src/config/atlasTransport.js';
import mongoose from 'mongoose';

const uri = 'mongodb+srv://fixture:example@cluster.example.mongodb.net/fixture';
test('Atlas transport uses driver-supported TLS options with certificate verification', async () => {
  for (const query of ['', '?tls=true&authSource=admin&retryWrites=true&w=majority']) {
    const client = new mongoose.mongo.MongoClient(uri + query, atlasTransport(uri + query));
    assert.equal(client.options.tls, true);
    assert.ok(client.options.secureContext);
    assert.notEqual(client.options.rejectUnauthorized, false);
    await client.close();
  }
});
test('Reject insecure transport, invalid targets and ambiguous duplicate flags', () => {
  for (const query of ['tls=false','ssl=false','tls=true&TLS=false','tlsInsecure=true',
    'tlsAllowInvalidCertificates=true','tlsAllowInvalidHostnames=true','proxyHost=other']) {
    assert.throws(() => atlasTransport(uri + '?' + query), /ATLAS/);
  }
  for (const value of ['invalid', uri.replace('+srv',''), uri.replace('.net/', '.net.example.org/'), uri.replace('/fixture','/')]) {
    assert.throws(() => atlasTransport(value), /INVALID_ATLAS_URI/);
  }
});

