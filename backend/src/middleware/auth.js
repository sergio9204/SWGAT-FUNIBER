import { authAdmin, db } from '../firebase.js';

export async function requireAuthorizedUser(req, res, next) {
  try {
    if (!authAdmin || !db) {
      return res.status(503).json({ error: 'Firebase Admin no está configurado en el servidor.' });
    }
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Falta el token de autenticación.' });

    const decoded = await authAdmin.verifyIdToken(token);
    const userSnap = await db.collection('usuarios').doc(decoded.uid).get();

    if (!userSnap.exists) {
      return res.status(403).json({ error: 'El usuario no está registrado como usuario autorizado del sistema.' });
    }

    const user = userSnap.data();
    if (user.activo !== true || user.accesoAutorizado !== true) {
      return res.status(403).json({ error: 'La cuenta está inactiva o no tiene autorización de acceso.' });
    }

    req.user = {
      uid: decoded.uid,
      correo: decoded.email || user.correo || '',
      nombre: user.nombre || '',
      rol: user.rol || 'USUARIO',
    };
    next();
  } catch (error) {
    console.error('Error de autenticación:', error.message);
    return res.status(401).json({ error: 'Token inválido o expirado.' });
  }
}
