import { Router } from 'express';
import { db } from '../firebase.js';
import { requireAuthorizedUser } from '../middleware/auth.js';

const router = Router();
const ALLOWED_STATUS = ['Disponible', 'Asignado', 'En mantenimiento', 'De baja'];

router.use(requireAuthorizedUser);

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateAsset(body, partial = false) {
  const fields = ['identificador', 'categoria', 'marca', 'modelo', 'serial', 'ubicacion', 'responsable', 'observaciones'];
  const result = {};
  for (const field of fields) {
    if (body[field] !== undefined) result[field] = clean(body[field]);
  }
  if (body.estado !== undefined) result.estado = clean(body.estado);
  else if (!partial) result.estado = 'Disponible';

  if (!partial && (!result.identificador || !result.categoria)) {
    return { error: 'Identificador y categoría son obligatorios.' };
  }
  if (result.estado && !ALLOWED_STATUS.includes(result.estado)) {
    return { error: `Estado inválido. Usa: ${ALLOWED_STATUS.join(', ')}.` };
  }
  return { data: result };
}

router.get('/', async (req, res) => {
  try {
    const snapshot = await db.collection('activos').get();
    let assets = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    const q = clean(req.query.q).toLowerCase();
    const estado = clean(req.query.estado);
    if (q) {
      assets = assets.filter((a) =>
        ['identificador', 'categoria', 'marca', 'modelo', 'serial', 'responsable', 'ubicacion']
          .some((key) => String(a[key] || '').toLowerCase().includes(q))
      );
    }
    if (estado) assets = assets.filter((a) => a.estado === estado);
    assets.sort((a, b) => String(a.identificador || '').localeCompare(String(b.identificador || '')));
    res.json({ data: assets });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'No fue posible consultar los activos.' });
  }
});

router.post('/', async (req, res) => {
  try {
    const parsed = validateAsset(req.body || {});
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const data = {
      ...parsed.data,
      creadoPor: req.user.uid,
      fechaRegistro: new Date().toISOString(),
      fechaActualizacion: new Date().toISOString(),
    };
    const ref = await db.collection('activos').add(data);
    res.status(201).json({ data: { id: ref.id, ...data } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'No fue posible crear el activo.' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const ref = db.collection('activos').doc(req.params.id);
    const existing = await ref.get();
    if (!existing.exists) return res.status(404).json({ error: 'Activo no encontrado.' });
    const parsed = validateAsset(req.body || {}, true);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    await ref.update({ ...parsed.data, fechaActualizacion: new Date().toISOString(), actualizadoPor: req.user.uid });
    const updated = await ref.get();
    res.json({ data: { id: updated.id, ...updated.data() } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'No fue posible actualizar el activo.' });
  }
});

router.patch('/:id/status', async (req, res) => {
  try {
    const estado = clean(req.body?.estado);
    if (!ALLOWED_STATUS.includes(estado)) {
      return res.status(400).json({ error: `Estado inválido. Usa: ${ALLOWED_STATUS.join(', ')}.` });
    }
    const ref = db.collection('activos').doc(req.params.id);
    const existing = await ref.get();
    if (!existing.exists) return res.status(404).json({ error: 'Activo no encontrado.' });
    await ref.update({ estado, fechaActualizacion: new Date().toISOString(), actualizadoPor: req.user.uid });
    res.json({ ok: true, id: ref.id, estado });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'No fue posible cambiar el estado.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const ref = db.collection('activos').doc(req.params.id);
    const existing = await ref.get();

    if (!existing.exists) {
      return res.status(404).json({ error: 'Activo no encontrado.' });
    }

    await ref.delete();

    res.json({
      ok: true,
      message: 'Activo eliminado correctamente.',
      id: ref.id,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'No fue posible eliminar el activo.',
    });
  }
});

export default router;
