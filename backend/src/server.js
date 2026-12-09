import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import assetsRouter from './routes/assets.js';

const app = express();
const port = Number(process.env.PORT || 5000);
app.use(cors({ origin: true })); 
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'mvp-activos-api' }));
app.use('/api/assets', assetsRouter);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(port, '0.0.0.0', () => console.log(`API disponible en el puerto ${port}`));
