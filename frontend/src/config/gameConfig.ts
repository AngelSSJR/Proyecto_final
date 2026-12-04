
import Phaser from 'phaser';
import { MainMenuScene } from '../scenes/MainMenuScene';
import { CombatScene } from '../scenes/CombatScene';

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,

  width: 1280,
  height: 720,

  parent: 'game-container',
  backgroundColor: '#111827',

  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },

  scene: [MainMenuScene, CombatScene]
};
