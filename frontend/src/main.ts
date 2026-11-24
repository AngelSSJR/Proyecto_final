
import Phaser from 'phaser';
import { gameConfig } from './config/gameConfig';
import './style.css';

// Inicializar el videojuego
const game = new Phaser.Game(gameConfig);

// Referencia global para futuras tareas de depuración
export default game;
