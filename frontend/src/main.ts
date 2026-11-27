
import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig';
import { mountWelcomeScreen } from './ui/welcome/mountWelcomeScreen';
import { connectWelcomeToAuth } from './ui/auth/mountAuthScreen';
import './styles/base.css';

const uiRoot = document.querySelector<HTMLElement>('#ui-root');
if (!uiRoot) {
  throw new Error('No se encontró #ui-root');
}

mountWelcomeScreen(uiRoot);

/* Conectar el evento de bienvenida para abrir la pantalla de autenticación.
   Se invoca una sola vez para evitar listeners duplicados. */
connectWelcomeToAuth(uiRoot);

// Inicializar el videojuego
const game = new Phaser.Game(gameConfig);

// Referencia global para futuras tareas de depuración
export default game;
