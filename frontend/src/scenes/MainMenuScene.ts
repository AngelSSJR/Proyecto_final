
import Phaser from 'phaser';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenuScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#101827');

    this.add.text(640, 250, 'BATTLE WORLDS', {
      fontSize: '64px',
      color: '#ffffff',
      fontStyle: 'bold'
    }).setOrigin(0.5);

    this.add.text(640, 340, 'Preparando el campo de batalla...', {
      fontSize: '24px',
      color: '#94a3b8'
    }).setOrigin(0.5);
  }
}
