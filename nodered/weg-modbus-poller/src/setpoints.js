'use strict';

// Umbrales de una bomba: los de su tipo, pisados por los propios.
function getSetpoints(dev, alarmSetpoints) {
  const sp = alarmSetpoints || {};
  return { ...(sp.defaults || {})[dev.type], ...(sp.overrides || {})[dev.name] };
}

// Alarmas por setpoint (umbrales configurables). Complementan a la alarma
// interna del drive (hasAlarm). Se publican en el objeto del drive (camelCase,
// igual que el resto de los campos) y las consumen weg-api y el frontend.
function evaluateAlarms(data, dev, alarmSetpoints) {
  const sp = getSetpoints(dev, alarmSetpoints);
  // Temperatura relevante: IGBT en CFW, SCR en SSW (motorTemp suele venir 0).
  const temp = dev.type === 'SSW900' ? (data.scrTemp || 0) : (data.igbtTemp || 0);
  // Umbrales efectivos (0 o ausente = sin límite → no dispara)
  data.spCurrentHigh = sp.currentHigh || 0;
  data.spTempHigh = sp.tempHigh || 0;
  data.spPowerHigh = sp.powerHigh || 0;
  data.spCommErrorMax = sp.commErrorMax || 0;

  if (!data.online) {
    data.alarmCurrentHigh = false;
    data.alarmTempHigh = false;
    data.alarmPowerHigh = false;
    data.alarmCommHigh = false;
    data.hasAlarmSp = false;
    return;
  }
  data.alarmCurrentHigh = data.spCurrentHigh > 0 && (data.current || 0) > data.spCurrentHigh;
  data.alarmTempHigh = data.spTempHigh > 0 && temp > data.spTempHigh;
  data.alarmPowerHigh = data.spPowerHigh > 0 && (data.power || 0) > data.spPowerHigh;
  data.alarmCommHigh = data.spCommErrorMax > 0 && (data.commErrors || 0) > data.spCommErrorMax;
  data.hasAlarmSp = data.alarmCurrentHigh || data.alarmTempHigh || data.alarmPowerHigh || data.alarmCommHigh;
}

module.exports = { evaluateAlarms };
