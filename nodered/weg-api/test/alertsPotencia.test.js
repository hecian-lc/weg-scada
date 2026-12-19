'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const configService = require('../src/services/config');
const alerts = require('../src/services/alerts');

test('potencia alta avisa una vez al superar el umbral y vuelve a avisar recién tras normalizarse', () => {
  const origGet = configService.get;
  const origLog = console.log;
  const logs = [];
  const t0 = Date.now();
  console.log = (...a) => { if (String(a[0]).startsWith('[ALERT]')) logs.push(String(a[0])); };
  configService.get = () => ({ alarmSetpoints: { defaults: { CFW900: { powerHigh: 300 } }, overrides: {} } });
  const ciclo = (power, t) => {
    configService.deviceStates.set('P1', { name: 'P1', type: 'CFW900', online: true, power });
    alerts.evaluate(t0 + t);
  };
  try {
    ciclo(300, 0);
    assert.equal(logs.length, 0);
    ciclo(310, 5000);
    ciclo(320, 3600_000);          // sigue alta, ya fuera del cooldown: no repite
    assert.equal(logs.length, 1);
    assert.match(logs[0], /P1 — POTENCIA_ALTA: 310\.0kW > SP 300kW/);
    ciclo(200, 3605_000);
    ciclo(305, 3610_000);
    assert.equal(logs.length, 2);
  } finally {
    console.log = origLog;
    configService.get = origGet;
    configService.deviceStates.delete('P1');
  }
});
