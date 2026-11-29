'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.CONFIG_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'carga-')), 'config.json');
const reports = require('../src/services/reports');
const alarmLog = require('../src/services/alarmLog');
const informes = require('../src/services/informes');
const { tarjetas } = require('../src/services/tarjetas');

test('informes en fila: nunca más de 2 a la vez, todos terminan', async () => {
  let activos = 0, max = 0;
  const tarea = () => informes._enFila(async () => {
    activos++; max = Math.max(max, activos);
    await new Promise((r) => setTimeout(r, 10));
    activos--;
    return 'ok';
  });
  const r = await Promise.all([tarea(), tarea(), tarea(), tarea(), tarea()]);
  assert.equal(max, 2);
  assert.deepEqual(r, ['ok', 'ok', 'ok', 'ok', 'ok']);
});

test('informes en fila: un error libera el lugar', async () => {
  await assert.rejects(informes._enFila(async () => { throw new Error('x'); }), /x/);
  await assert.rejects(informes._enFila(async () => { throw new Error('y'); }), /y/);
  assert.equal(await informes._enFila(async () => 1), 1);
});

test('tarjetas: un solo cálculo a la vez; vencido devuelve el anterior y recalcula aparte', async () => {
  let n = 0, soltar;
  const origQ = reports.queryInflux, origH = alarmLog.history;
  reports.queryInflux = async () => { n++; await new Promise((r) => { soltar = r; setTimeout(r, 5); }); return []; };
  alarmLog.history = async () => [];
  try {
    const T = 1_000_000;
    const [a, b] = await Promise.all([tarjetas(T), tarjetas(T)]);
    assert.equal(n, 2);                     // running + current, una sola vez para los dos pedidos
    assert.deepEqual(a, b);
    const c = await tarjetas(T + 61_000);   // vencido: el anterior, sin esperar
    assert.deepEqual(c, a);
    await tarjetas(T + 61_001);             // mientras recalcula no lanza otro
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(n, 4);
  } finally {
    reports.queryInflux = origQ; alarmLog.history = origH;
  }
});
