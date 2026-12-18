'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createAlarmsRouter } = require('../src/routes/alarms');
const { replicaWriteGuard } = require('../src/middleware/replicaMode');
const { toLine } = require('../src/services/alarmLog');

// Influx falso: un arreglo de eventos.
function fakeIo(events) {
  return { read: async () => events, write: async (ev) => { events.push(...ev); } };
}

const base = () => [
  { device: '*', type: '*', status: 'ack_desde', text: '', ts: 100 },
  { device: 'SAER 3', type: 'FALLA', status: 'start', text: 'F070', ts: 1000 },
  { device: 'SAER 2', type: 'TEMP_ALTA', status: 'start', text: '71 °C', ts: 2000 },
];

async function serve(role, events, { replica = false } = {}) {
  const app = express();
  app.use(express.json());
  if (role) app.use((req, _res, next) => { req.auth = { role, user: 'demo' }; next(); });
  app.use(replicaWriteGuard(replica));
  app.use('/api/alarms', createAlarmsRouter({ io: fakeIo(events) }));
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const url = `http://127.0.0.1:${server.address().port}/api/alarms`;
  const post = (p, body) => fetch(url + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  return {
    post,
    get: async (p) => (await fetch(url + p)).json(),
    close: () => new Promise((r) => server.close(r)),
  };
}

test('operador reconoce una alarma: queda quién y cuándo, y sigue activa en contorno', async () => {
  const s = await serve('operador', base());
  try {
    const r = await s.post('/ack', { device: 'SAER 3', type: 'FALLA', start: 1000 });
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { acked: 1 });
    const { alarms } = await s.get('/activas');
    const f = alarms.find((a) => a.type === 'FALLA');
    assert.equal(f.ack.user, 'demo');
    assert.ok(Number.isFinite(f.ack.ts));
    assert.equal(f.pendiente, false);
    assert.equal(f.end, null);
    assert.equal(alarms.find((a) => a.type === 'TEMP_ALTA').pendiente, true);
    // Reconocer de nuevo no escribe otro evento
    assert.deepEqual(await (await s.post('/ack', { device: 'SAER 3', type: 'FALLA', start: 1000 })).json(), { acked: 0 });
  } finally { await s.close(); }
});

test('reconocer todas reconoce las pendientes, activas y normalizadas', async () => {
  const ev = base();
  ev.push({ device: 'SAER 1', type: 'CORRIENTE_ALTA', status: 'start', text: '612 A', ts: 3000 });
  ev.push({ device: 'SAER 1', type: 'CORRIENTE_ALTA', status: 'end', text: '612 A', ts: 4000 });
  const s = await serve('admin', ev);
  try {
    assert.equal((await s.get('/activas')).alarms.length, 3);
    const r = await s.post('/ack-todas');
    assert.deepEqual(await r.json(), { acked: 3 });
    const { alarms } = await s.get('/activas');
    // la normalizada ya reconocida sale de activas; las vigentes quedan, reconocidas
    assert.deepEqual(alarms.map((a) => [a.device, a.pendiente]).sort(), [['SAER 2', false], ['SAER 3', false]]);
    const hist = (await s.get('/')).alarms;
    assert.equal(hist.find((a) => a.device === 'SAER 1').ack.user, 'demo');
  } finally { await s.close(); }
});

test('una alarma que se normaliza sin reconocer queda pendiente hasta que la reconocen', async () => {
  const ev = base();
  ev.push({ device: 'SAER 3', type: 'FALLA', status: 'end', text: 'F070', ts: 5000 });
  const s = await serve('operador', ev);
  try {
    let f = (await s.get('/activas')).alarms.find((a) => a.type === 'FALLA');
    assert.equal(f.end, 5000);
    assert.equal(f.pendiente, true);
    assert.equal(f.ack, null);
    await s.post('/ack', { device: 'SAER 3', type: 'FALLA', start: 1000 });
    f = (await s.get('/activas')).alarms.find((a) => a.type === 'FALLA');
    assert.equal(f, undefined);
  } finally { await s.close(); }
});

test('lo terminado antes de ack_desde no pide reconocimiento', async () => {
  const ev = [
    { device: 'A', type: 'FALLA', status: 'start', text: 'x', ts: 10 },
    { device: 'A', type: 'FALLA', status: 'end', text: 'x', ts: 20 },
    { device: '*', type: '*', status: 'ack_desde', text: '', ts: 100 },
  ];
  const s = await serve('operador', ev);
  try {
    assert.deepEqual((await s.get('/activas')).alarms, []);
    assert.equal((await s.get('/')).alarms[0].pendiente, false);
  } finally { await s.close(); }
});

test('permiso denegado: rol sin permiso 403, sin sesión 403, réplica 409; no se escribe nada', async () => {
  for (const [role, opts, status] of [['lectura', {}, 403], [null, {}, 403], ['admin', { replica: true }, 409]]) {
    const ev = base();
    const s = await serve(role, ev, opts);
    try {
      assert.equal((await s.post('/ack', { device: 'SAER 3', type: 'FALLA', start: 1000 })).status, status);
      assert.equal((await s.post('/ack-todas')).status, status);
      assert.equal(ev.length, 3);
    } finally { await s.close(); }
  }
});

test('sin comunicación no se reconoce: queda activa sin pendiente y reconocer todas no la toca', async () => {
  const ev = [
    { device: '*', type: '*', status: 'ack_desde', text: '', ts: 100 },
    { device: 'SAER 8', type: 'SIN_COMUNICACION', status: 'start', text: 'x', ts: 1000 },
  ];
  const s = await serve('operador', ev);
  try {
    assert.equal((await s.get('/activas')).alarms[0].pendiente, false);
    assert.deepEqual(await (await s.post('/ack-todas')).json(), { acked: 0 });
  } finally { await s.close(); }
});

test('ack con datos inválidos 400, alarma inexistente 404', async () => {
  const s = await serve('operador', base());
  try {
    assert.equal((await s.post('/ack', { device: 'SAER 3', type: 'FALLA' })).status, 400);
    assert.equal((await s.post('/ack', { device: 'SAER 3', type: 'FALLA', start: 999 })).status, 404);
  } finally { await s.close(); }
});

test('toLine del ack lleva tag ev=ack, usuario e inicio', () => {
  assert.equal(
    toLine({ device: 'SAER 3', type: 'FALLA', status: 'ack', user: 'de"mo', start: 1000, ts: 7 }),
    'alarm_events,device=SAER\\ 3,type=FALLA,ev=ack status="ack",text="",user="de\\"mo",start="1000" 7'
  );
});

test('activas: varios pedidos seguidos leen Influx una sola vez', async () => {
  const alarmLog = require('../src/services/alarmLog');
  let lecturas = 0;
  const io = { read: async () => { lecturas++; return []; }, write: async () => {} };
  await Promise.all([alarmLog.active(io), alarmLog.active(io), alarmLog.active(io)]);
  assert.equal(lecturas, 1);
});

test('activas: reconocer invalida la caché y la próxima lectura ya trae el reconocimiento', async () => {
  const alarmLog = require('../src/services/alarmLog');
  const io = fakeIo(base());
  assert.equal((await alarmLog.active(io)).find((a) => a.type === 'FALLA').pendiente, true);
  await alarmLog.acknowledge({ device: 'SAER 3', type: 'FALLA', start: 1000 }, 'demo', io);
  assert.equal((await alarmLog.active(io)).find((a) => a.type === 'FALLA').pendiente, false);
});

test('activas: una lectura vieja que falla no borra la más nueva de la caché', async () => {
  const alarmLog = require('../src/services/alarmLog');
  let falla, lecturas = 0;
  const io = { read: () => { lecturas++; return lecturas === 1 ? new Promise((_, r) => { falla = r; }) : Promise.resolve([]); }, write: async () => {} };
  const vieja = alarmLog.active(io);
  await alarmLog.acknowledge(null, 'demo', io).catch(() => {}); // invalida mientras la vieja sigue en curso
  const nueva = alarmLog.active(io);
  falla(new Error('influx'));
  await assert.rejects(vieja);
  await nueva;
  await alarmLog.active(io);
  assert.equal(lecturas, 3); // vieja, la del reconocimiento y la nueva; la última vino de la caché
});
