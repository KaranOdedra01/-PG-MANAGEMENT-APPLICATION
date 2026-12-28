import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'multi_pg_isolation_test_jwt_secret_key_minimum_32_chars';
process.env.REMOTE_AI_ENABLED = 'false';

const { default: app } = await import('../src/server.js');

describe('Multi-PG Admin Isolation & Same-Name/Password Disambiguation', () => {
  let replSet;
  let pgAToken, pgBToken, pgACode, pgBCode, pgARoomId, pgBRoomId, pgARahulMemberId, pgBRahulMemberId;

  before(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri('multi_pg_test'));
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  });

  after(async () => {
    await mongoose.disconnect();
    await replSet?.stop();
  });

  it('allows two separate admins to register independent PG workspaces', async () => {
    const resA = await request(app).post('/api/auth/register-pg').send({
      pgName: 'Alpha Residency',
      pgCode: 'ALPHA1',
      address: 'Road 1, Pune',
      name: 'Admin Alpha',
      email: 'owner@alpha.test',
      password: 'Password@123'
    });
    assert.equal(resA.status, 201, JSON.stringify(resA.body));
    pgAToken = resA.body.data.token;
    pgACode = resA.body.data.pgCode;
    assert.equal(pgACode, 'ALPHA1');
    assert.equal(resA.body.data.memberId, 'ALPHA1-A001');

    const resB = await request(app).post('/api/auth/register-pg').send({
      pgName: 'Beta Co-Living',
      pgCode: 'BETA02',
      address: 'Road 2, Mumbai',
      name: 'Admin Beta',
      email: 'owner@beta.test',
      password: 'Password@123'
    });
    assert.equal(resB.status, 201, JSON.stringify(resB.body));
    pgBToken = resB.body.data.token;
    pgBCode = resB.body.data.pgCode;
    assert.equal(pgBCode, 'BETA02');
    assert.equal(resB.body.data.memberId, 'BETA02-A001');
  });

  it('allows BOTH PGs to have Room #101 independently without collision', async () => {
    const rA = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${pgAToken}`)
      .send({ roomNumber: '101', floor: 1, type: 'single', capacity: 1, rent: 9000 });
    assert.equal(rA.status, 201, JSON.stringify(rA.body));
    pgARoomId = rA.body.data._id;

    const rB = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${pgBToken}`)
      .send({ roomNumber: '101', floor: 1, type: 'double', capacity: 2, rent: 13000 });
    assert.equal(rB.status, 201, JSON.stringify(rB.body));
    pgBRoomId = rB.body.data._id;

    const listA = await request(app).get('/api/rooms').set('Authorization', `Bearer ${pgAToken}`);
    assert.equal(listA.body.data.length, 1);
    assert.equal(listA.body.data[0].rent, 9000);

    const listB = await request(app).get('/api/rooms').set('Authorization', `Bearer ${pgBToken}`);
    assert.equal(listB.body.data.length, 1);
    assert.equal(listB.body.data[0].rent, 13000);
  });

  it('allows same name, same email, AND same password in both PGs with unique Member IDs', async () => {
    const tA = await request(app)
      .post('/api/tenants/onboard')
      .set('Authorization', `Bearer ${pgAToken}`)
      .send({
        name: 'Rahul Sharma',
        email: 'rahul@shared.test',
        phone: '+91 90000 11111',
        password: 'Password@123',
        roomId: pgARoomId
      });
    assert.equal(tA.status, 201, JSON.stringify(tA.body));
    pgARahulMemberId = tA.body.data.memberId;

    const tB = await request(app)
      .post('/api/tenants/onboard')
      .set('Authorization', `Bearer ${pgBToken}`)
      .send({
        name: 'Rahul Sharma',
        email: 'rahul@shared.test',
        phone: '+91 90000 22222',
        password: 'Password@123',
        roomId: pgBRoomId
      });
    assert.equal(tB.status, 201, JSON.stringify(tB.body));
    pgBRahulMemberId = tB.body.data.memberId;

    assert.notEqual(pgARahulMemberId, pgBRahulMemberId);
    assert.ok(pgARahulMemberId.startsWith('ALPHA1-'));
    assert.ok(pgBRahulMemberId.startsWith('BETA02-'));
  });

  it('returns 409 PG_SELECTION_REQUIRED when email+password matches multiple PGs without PG Code', async () => {
    const wrong = await request(app).post('/api/auth/login').send({
      email: 'rahul@shared.test',
      password: 'WrongPassword'
    });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.matches, undefined);

    const ambig = await request(app).post('/api/auth/login').send({
      email: 'rahul@shared.test',
      password: 'Password@123'
    });
    assert.equal(ambig.status, 409);
    assert.equal(ambig.body.code, 'PG_SELECTION_REQUIRED');
    assert.equal(ambig.body.matches.length, 2);
    const codes = ambig.body.matches.map((m) => m.pgCode).sort();
    assert.deepEqual(codes, ['ALPHA1', 'BETA02']);
  });

  it('authenticates the exact PG cleanly via PG Code OR Member ID', async () => {
    const byCode = await request(app).post('/api/auth/login').send({
      email: 'rahul@shared.test',
      pgCode: 'BETA02',
      password: 'Password@123'
    });
    assert.equal(byCode.status, 200);
    assert.equal(byCode.body.data.pgCode, 'BETA02');
    assert.equal(byCode.body.data.memberId, pgBRahulMemberId);

    const byMemberId = await request(app).post('/api/auth/login').send({
      identifier: pgARahulMemberId,
      password: 'Password@123'
    });
    assert.equal(byMemberId.status, 200);
    assert.equal(byMemberId.body.data.pgCode, 'ALPHA1');
    assert.equal(byMemberId.body.data.memberId, pgARahulMemberId);
  });

  it('blocks cross-PG access to rooms, tenants, settings, and expenses', async () => {
    const crossRoom = await request(app)
      .get(`/api/rooms/${pgBRoomId}`)
      .set('Authorization', `Bearer ${pgAToken}`);
    assert.equal(crossRoom.status, 404);

    const crossOnboard = await request(app)
      .post('/api/tenants/onboard')
      .set('Authorization', `Bearer ${pgAToken}`)
      .send({
        name: 'Intruder',
        email: 'intruder@test.com',
        phone: '+91 91111 11111',
        roomId: pgBRoomId
      });
    assert.equal(crossOnboard.status, 404);

    const setA = await request(app).get('/api/settings').set('Authorization', `Bearer ${pgAToken}`);
    const setB = await request(app).get('/api/settings').set('Authorization', `Bearer ${pgBToken}`);
    assert.equal(setA.body.data.pgCode, 'ALPHA1');
    assert.equal(setB.body.data.pgCode, 'BETA02');
    assert.notEqual(String(setA.body.data._id), String(setB.body.data._id));

    const tenantsA = await request(app).get('/api/tenants').set('Authorization', `Bearer ${pgAToken}`);
    assert.equal(tenantsA.body.data.length, 1);
    const { User, Tenant, Room, MealSubscription } = mongoose.models;
    const stay = await Tenant.findById(tenantsA.body.data[0]._id);
    const owner = await User.findOne({pgCode:'BETA02',role:'admin'});
    const staff = await User.create({name:'Beta staff',role:'staff',pgId:owner.pgId,
      pgCode:owner.pgCode,memberId:'BETA02-S099',email:'beta-staff@example.org',password:'TestPassword123!'});
    const jwt = (await import('jsonwebtoken')).default;
    const staffToken = jwt.sign({id:staff._id,role:staff.role,pgId:staff.pgId},process.env.JWT_SECRET);
    const snapshot = () => Promise.all([Tenant.findById(stay._id).lean(), Room.findById(stay.roomId).lean(),
      User.findById(stay.userId).lean(), MealSubscription.findOne({userId:stay.userId}).lean()]);
    const before = await snapshot();
    for (const token of [pgBToken,staffToken]) {
      for (const method of ['post','patch']) {
        await request(app)[method]('/api/tenants/'+stay.id+'/checkout')
          .set('Authorization','Bearer '+token).expect(404);
      }
    }
    assert.deepEqual(await snapshot(),before);
    await request(app).patch('/api/tenants/'+stay.id+'/checkout')
      .set('Authorization','Bearer '+pgAToken).expect(200);
    assert.equal(tenantsA.body.data[0].phone, '+91 90000 11111');
  });
});
