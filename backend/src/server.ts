import express from 'express';
import cors from 'cors';

// Crear la aplicación de Express
const app = express();

// Configuración de middlewares
app.use(cors());
app.use(express.json());

// Ruta inicial para comprobar el servidor
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'BATTLE WORLDS API funcionando correctamente'
  });
});

// Puerto del servidor
const PORT = 3001;

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`BATTLE WORLDS API ejecutándose en http://localhost:${PORT}`);
});
