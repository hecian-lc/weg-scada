'use strict';

const express = require('express');
const alarmLog = require('../services/alarmLog');

const MAX_ROWS = 5000;
// Roles que reconocen alarmas: el operador de turno también (decisión del 14/12/2026).
const ACK_ROLES = new Set(['operador', 'admin', 'superadmin']);

function requireAck(req, res, next) {
  if (!req.auth || !ACK_ROLES.has(req.auth.role)) {
    return res.status(403).json({ error: 'Tu usuario no puede reconocer alarmas' });
  }
  next();
}

// io: lectura/escritura de eventos (Influx en producción, un arreglo en las pruebas).
function createAlarmsRouter({ io } = {}) {
  const router = express.Router();

  // GET /api/alarms?from=<ms>&to=<ms>&device=<nombre> — historial de alarmas
  // (inicio/fin/reconocimiento) que se solapan con el rango; más recientes primero.
  router.get('/', async (req, res) => {
    const num = (v) => (v === undefined || v === '' ? undefined : Number(v));
    const from = num(req.query.from);
    const to = num(req.query.to);
    if ((from !== undefined && !Number.isFinite(from)) || (to !== undefined && !Number.isFinite(to))) {
      return res.status(400).json({ error: 'from/to deben ser milisegundos' });
    }
    try {
      const rows = await alarmLog.history({ from, to, device: req.query.device || undefined }, io);
      res.json({ alarms: rows.slice(0, MAX_ROWS), truncated: rows.length > MAX_ROWS });
    } catch (e) {
      res.status(502).json({ error: `No se pudo leer el historial: ${e.message}` });
    }
  });

  // GET /api/alarms/activas — vigentes y normalizadas sin reconocer.
  router.get('/activas', async (_req, res) => {
    try {
      res.json({ alarms: await alarmLog.active(io) });
    } catch (e) {
      res.status(502).json({ error: `No se pudieron leer las alarmas: ${e.message}` });
    }
  });

  // POST /api/alarms/ack { device, type, start } — reconoce una alarma.
  router.post('/ack', requireAck, async (req, res) => {
    const { device, type, start } = req.body || {};
    if (typeof device !== 'string' || !device || typeof type !== 'string' || !type || !Number.isFinite(start)) {
      return res.status(400).json({ error: 'Faltan device, type o start (ms)' });
    }
    try {
      const r = await alarmLog.acknowledge({ device, type, start }, req.auth.user, io);
      if (!r.found) return res.status(404).json({ error: 'No existe esa alarma' });
      res.json({ acked: r.acked });
    } catch (e) {
      res.status(502).json({ error: `No se pudo reconocer la alarma: ${e.message}` });
    }
  });

  // POST /api/alarms/ack-todas — reconoce todas las pendientes.
  router.post('/ack-todas', requireAck, async (req, res) => {
    try {
      const r = await alarmLog.acknowledge(null, req.auth.user, io);
      res.json({ acked: r.acked });
    } catch (e) {
      res.status(502).json({ error: `No se pudieron reconocer las alarmas: ${e.message}` });
    }
  });

  return router;
}

module.exports = { createAlarmsRouter, ACK_ROLES };
