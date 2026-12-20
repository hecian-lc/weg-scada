'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluateAlarms } = require('../src/setpoints');

const SAER = { name: 'SAER 1', type: 'CFW900' };
const evaluar = (data, setpoints, dev = SAER) => {
  const d = { online: true, current: 0, igbtTemp: 0, scrTemp: 0, power: 0, commErrors: 0, ...data };
  evaluateAlarms(d, dev, setpoints);
  return d;
};

test('potencia sobre el umbral alarma; igual o por debajo, no', () => {
  const sp = { defaults: { CFW900: { powerHigh: 300 } } };
  const alta = evaluar({ power: 300.1 }, sp);
  assert.equal(alta.alarmPowerHigh, true);
  assert.equal(alta.spPowerHigh, 300);
  assert.equal(alta.hasAlarmSp, true);
  const justo = evaluar({ power: 300 }, sp);
  assert.equal(justo.alarmPowerHigh, false);
  assert.equal(justo.hasAlarmSp, false);
});

test('sin umbral de potencia (ausente o 0) no alarma', () => {
  for (const sp of [undefined, {}, { defaults: { CFW900: { powerHigh: 0 } } }]) {
    const d = evaluar({ power: 999 }, sp);
    assert.equal(d.alarmPowerHigh, false);
    assert.equal(d.hasAlarmSp, false);
  }
});

test('el umbral de la bomba le gana al de su tipo', () => {
  const sp = { defaults: { CFW900: { powerHigh: 300 } }, overrides: { 'SAER 1': { powerHigh: 400 } } };
  assert.equal(evaluar({ power: 350 }, sp).alarmPowerHigh, false);
  assert.equal(evaluar({ power: 350 }, sp, { name: 'SAER 2', type: 'CFW900' }).alarmPowerHigh, true);
});

test('sin comunicación no hay alarmas por umbral', () => {
  const sp = { defaults: { CFW900: { currentHigh: 1, tempHigh: 1, commErrorMax: 1, powerHigh: 1 } } };
  const d = evaluar({ online: false, current: 9, igbtTemp: 9, power: 9, commErrors: 9 }, sp);
  for (const k of ['alarmCurrentHigh', 'alarmTempHigh', 'alarmCommHigh', 'alarmPowerHigh', 'hasAlarmSp']) assert.equal(d[k], false, k);
});

test('corriente, temperatura (SCR en SSW900) y errores siguen alarmando igual', () => {
  const sp = { defaults: { CFW900: { currentHigh: 100, tempHigh: 90, commErrorMax: 5 }, SSW900: { tempHigh: 90 } } };
  assert.equal(evaluar({ current: 101 }, sp).alarmCurrentHigh, true);
  assert.equal(evaluar({ igbtTemp: 91 }, sp).alarmTempHigh, true);
  assert.equal(evaluar({ commErrors: 6 }, sp).alarmCommHigh, true);
  const ssw = { name: 'S', type: 'SSW900' };
  assert.equal(evaluar({ scrTemp: 91 }, sp, ssw).alarmTempHigh, true);
  assert.equal(evaluar({ igbtTemp: 91 }, sp, ssw).alarmTempHigh, false);
});
