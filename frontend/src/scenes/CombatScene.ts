import Phaser from 'phaser';
import { applyLightningSlow, activateSpecialAbility } from '../combat/combatAbilities';
import { BASIC_ATTACK, beginBasicAttack, isAttackActive, tickAttack } from '../combat/combatAttacks';
import { decideAiIntent, createAiMemory, type AiMemory } from '../combat/combatAI';
import { LOCAL_ARENA, PROVISIONAL_MATCH_SECONDS } from '../combat/combatConfig';
import { attackBounds, fighterBounds, intersects, resolveBodyOverlap } from '../combat/combatCollision';
import {
  onCombatCommand,
  publishCombatExitRequest,
  publishCombatFinished,
  publishCombatSnapshot,
  type CombatUiCommand,
} from '../combat/combatBridge';
import { applyCombatDamage } from '../combat/combatDamage';
import { moveCombatant } from '../combat/combatMovement';
import { resolveHealthOutcome, resolveTimeOutcome } from '../combat/combatResults';
import { CombatStateMachine } from '../combat/combatStateMachine';
import { COUNTDOWN_SECONDS, tickCountdown, tickMatchClock } from '../combat/combatTimer';
import type {
  CombatIntent,
  CombatProjectile,
  CombatResult,
  CombatSnapshot,
  CombatantRuntime,
  FighterDefinition,
  LocalCombatLaunch,
} from '../combat/combatTypes';

interface CombatSceneData {
  readonly launch?: LocalCombatLaunch;
}

interface FighterVisual {
  readonly container: Phaser.GameObjects.Container;
  readonly body: Phaser.GameObjects.Graphics;
  readonly aura: Phaser.GameObjects.Graphics;
  readonly name: Phaser.GameObjects.Text;
  readonly prototypeTag: Phaser.GameObjects.Text;
}

interface ImpactEffect {
  readonly graphic: Phaser.GameObjects.Graphics;
  ageMs: number;
  readonly durationMs: number;
}

type CombatKeys = Record<'left' | 'right' | 'jump' | 'jumpAlt' | 'attack' | 'guard' | 'ability' | 'abilityAlt', Phaser.Input.Keyboard.Key>;

const PUBLISH_INTERVAL_MS = 100;
const FIGHTER_HEIGHT = 142;

function createRuntime(definition: FighterDefinition, side: 'player' | 'opponent', x: number): CombatantRuntime {
  return {
    ...definition,
    side,
    x,
    footY: LOCAL_ARENA.groundY,
    velocityX: 0,
    velocityY: 0,
    health: definition.stats.maxHealth,
    facing: side === 'player' ? 1 : -1,
    guarding: false,
    grounded: true,
    stunRemainingMs: 0,
    slowRemainingMs: 0,
    slowMultiplier: 1,
    abilityCooldownMs: 0,
    attackCooldownMs: 0,
    attackElapsedMs: -1,
    attackHitApplied: false,
    dashTargetX: null,
    dashRemainingMs: 0,
  };
}

export class CombatScene extends Phaser.Scene {
  private launch: LocalCombatLaunch | null = null;
  private machine = new CombatStateMachine();
  private player: CombatantRuntime | null = null;
  private opponent: CombatantRuntime | null = null;
  private playerVisual: FighterVisual | null = null;
  private opponentVisual: FighterVisual | null = null;
  private keys: CombatKeys | null = null;
  private aiMemory: AiMemory = createAiMemory();
  private lifetime: AbortController | null = null;
  private readonly projectiles: CombatProjectile[] = [];
  private readonly projectileViews = new Map<CombatProjectile, Phaser.GameObjects.Arc>();
  private readonly impacts: ImpactEffect[] = [];
  private countdownSeconds = COUNTDOWN_SECONDS;
  private remainingSeconds = PROVISIONAL_MATCH_SECONDS;
  private elapsedSeconds = 0;
  private playerDamageDealt = 0;
  private opponentDamageDealt = 0;
  private publishElapsedMs = 0;
  private visualTimeMs = 0;
  private reducedMotion = false;
  private finished = false;
  private matchId = '';
  private countdownText: Phaser.GameObjects.Text | null = null;

  constructor() {
    super('CombatScene');
  }

  init(data: CombatSceneData): void {
    this.launch = data.launch ?? null;
  }

  create(): void {
    if (!this.launch) {
      this.add.text(640, 360, 'No hay configuración local de combate.', {
        fontSize: '24px', color: '#fca5a5',
      }).setOrigin(0.5);
      publishCombatExitRequest();
      return;
    }

    this.machine = new CombatStateMachine();
    this.matchId = typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    this.player = createRuntime(this.launch.player, 'player', 360);
    this.opponent = createRuntime(this.launch.opponent, 'opponent', 920);
    this.aiMemory = createAiMemory();
    this.projectiles.length = 0;
    this.impacts.length = 0;
    this.countdownSeconds = COUNTDOWN_SECONDS;
    this.remainingSeconds = PROVISIONAL_MATCH_SECONDS;
    this.elapsedSeconds = 0;
    this.playerDamageDealt = 0;
    this.opponentDamageDealt = 0;
    this.publishElapsedMs = 0;
    this.visualTimeMs = 0;
    this.finished = false;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.drawArena();
    this.playerVisual = this.createFighterVisual(this.player, 0x111827);
    this.opponentVisual = this.createFighterVisual(this.opponent, 0x111827);
    this.countdownText = this.add.text(640, 178, '3', {
      fontFamily: 'Georgia, serif', fontSize: '88px', color: '#f8fafc',
      stroke: '#111827', strokeThickness: 8,
    }).setOrigin(0.5).setDepth(20);

    this.keys = this.input.keyboard?.addKeys({
      left: 'A', right: 'D', jump: 'W', jumpAlt: 'SPACE', attack: 'J', guard: 'K', ability: 'L', abilityAlt: 'N',
    }) as CombatKeys | undefined ?? null;
    this.input.keyboard?.on('keydown-ESC', this.onPauseKey, this);
    this.input.keyboard?.on('keydown-P', this.onPauseKey, this);

    this.lifetime = new AbortController();
    onCombatCommand(this.handleCommand, this.lifetime.signal);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
    this.publishSnapshot();
  }

  update(_time: number, deltaMs: number): void {
    if (!this.player || !this.opponent || this.finished) return;
    const deltaSeconds = Math.min(deltaMs, 50) / 1000;

    if (this.machine.state === 'COUNTDOWN') {
      this.countdownSeconds = tickCountdown(this.countdownSeconds, deltaSeconds);
      if (this.countdownSeconds <= 0) {
        this.machine.transition('ACTIVE');
        if (this.countdownText) this.countdownText.setText('¡LUCHA!');
        this.time.delayedCall(650, () => this.countdownText?.setVisible(false));
        this.publishSnapshot();
      } else {
        this.countdownText?.setText(String(Math.ceil(this.countdownSeconds)));
      }
      return;
    }

    if (this.machine.state !== 'ACTIVE') return;

    this.elapsedSeconds += deltaSeconds;
    this.remainingSeconds = tickMatchClock(this.remainingSeconds, deltaSeconds);
    this.visualTimeMs += deltaMs;
    this.tickCombatTimers(deltaMs);
    this.faceEachOther();

    const playerIntent = this.readPlayerIntent();
    const opponentIntent = decideAiIntent(
      this.aiMemory,
      this.launch?.difficulty ?? 'NORMAL',
      this.opponent,
      this.player,
      deltaMs,
    );

    this.applyIntent(this.player, playerIntent, this.opponent);
    this.applyIntent(this.opponent, opponentIntent, this.player);

    const opponentDashBefore = this.opponent.dashRemainingMs;
    const playerDashBefore = this.player.dashRemainingMs;
    moveCombatant(this.player, playerIntent, deltaSeconds, LOCAL_ARENA);
    moveCombatant(this.opponent, opponentIntent, deltaSeconds, LOCAL_ARENA);
    if (playerDashBefore > 0 && this.player.dashRemainingMs === 0) this.tryApplyDashSlow(this.player, this.opponent);
    if (opponentDashBefore > 0 && this.opponent.dashRemainingMs === 0) this.tryApplyDashSlow(this.opponent, this.player);
    resolveBodyOverlap(this.player, this.opponent);
    this.faceEachOther();

    this.resolveBasicAttacks();
    this.resolveProjectiles(deltaSeconds);
    this.updateVisuals();
    this.updateImpacts(deltaMs);
    this.publishElapsedMs += deltaMs;

    if (this.resolveMatchEnd()) return;
    if (this.publishElapsedMs >= PUBLISH_INTERVAL_MS) {
      this.publishElapsedMs = 0;
      this.publishSnapshot();
    }
  }

  private readonly handleCommand = (command: CombatUiCommand): void => {
    switch (command) {
      case 'pause':
        if (this.machine.transition('PAUSED')) this.publishSnapshot();
        break;
      case 'resume':
        if (this.machine.transition('ACTIVE')) this.publishSnapshot();
        break;
      case 'restart':
        if (this.launch && this.machine.state !== 'DESTROYED') this.scene.restart({ launch: this.launch });
        break;
    }
  };

  private readonly onPauseKey = (): void => {
    if (this.machine.state === 'ACTIVE') this.handleCommand('pause');
    else if (this.machine.state === 'PAUSED') this.handleCommand('resume');
  };

  private readonly onShutdown = (): void => {
    this.lifetime?.abort();
    this.lifetime = null;
    this.input.keyboard?.off('keydown-ESC', this.onPauseKey, this);
    this.input.keyboard?.off('keydown-P', this.onPauseKey, this);
    if (this.machine.state !== 'DESTROYED') this.machine.transition('DESTROYED');
    for (const view of this.projectileViews.values()) view.destroy();
    this.projectileViews.clear();
    this.projectiles.length = 0;
    for (const impact of this.impacts) impact.graphic.destroy();
    this.impacts.length = 0;
  };

  private drawArena(): void {
    this.cameras.main.setBackgroundColor('#0a0e16');
    const art = this.add.graphics().setDepth(0);
    art.fillStyle(0x111827, 1).fillRect(0, 0, 1280, 720);
    art.fillStyle(0x263042, 0.45).fillCircle(260, 220, 250);
    art.fillStyle(0x5b2027, 0.32).fillCircle(1040, 220, 270);
    art.fillStyle(0x121a28, 1);
    art.fillTriangle(0, 430, 240, 190, 450, 430);
    art.fillTriangle(260, 430, 600, 160, 850, 430);
    art.fillTriangle(690, 430, 1010, 205, 1280, 430);
    art.fillStyle(0x0c111a, 0.98);
    art.fillRect(220, 284, 116, 178);
    art.fillRect(235, 244, 28, 218);
    art.fillRect(295, 226, 34, 236);
    art.fillTriangle(225, 286, 278, 230, 332, 286);
    art.fillRect(944, 272, 138, 190);
    art.fillRect(958, 226, 34, 236);
    art.fillRect(1030, 238, 35, 224);
    art.fillTriangle(944, 275, 1010, 212, 1082, 275);
    art.lineStyle(2, 0xf59e0b, 0.22).lineBetween(640, 190, 640, 476);
    art.fillStyle(0x252a32, 1).fillRect(0, 548, 1280, 172);
    art.fillStyle(0x3b3330, 1).fillRect(84, 574, 1112, 34);
    art.lineStyle(3, 0xf59e0b, 0.68).lineBetween(104, 574, 1176, 574);
    art.lineStyle(1, 0x94a3b8, 0.2);
    for (let x = 120; x < 1180; x += 80) art.lineBetween(x, 580, x - 22, 608);
    art.lineStyle(2, 0xdc2626, 0.18).strokeRect(103, 492, 1074, 116);

    this.add.text(640, 34, 'ARENA DE PRUEBA · ARTE PROVISIONAL', {
      fontSize: '14px', color: '#fbbf24', fontStyle: 'bold', letterSpacing: 3,
    }).setOrigin(0.5).setDepth(5);
    this.add.text(640, 642, 'REPRESENTACIÓN Y ESCENARIO PROCEDURALES · SIN ARTE CANÓNICO', {
      fontSize: '12px', color: '#9ca3af', letterSpacing: 1.2,
    }).setOrigin(0.5).setDepth(5);
  }

  private createFighterVisual(fighter: CombatantRuntime, shadowColor: number): FighterVisual {
    const container = this.add.container(fighter.x, fighter.footY).setDepth(10);
    const aura = this.add.graphics();
    aura.lineStyle(2, fighter.color, 0.24).strokeEllipse(0, -64, 78, 140);
    aura.lineStyle(1, 0xf8fafc, 0.18).strokeEllipse(0, -64, 62, 120);
    aura.fillStyle(shadowColor, 0.42).fillEllipse(0, 2, 84, 18);
    aura.setDepth(0);

    const body = this.add.graphics();
    body.fillStyle(fighter.color, 0.98);
    body.fillRoundedRect(-21, -99, 42, 57, 10);
    body.fillTriangle(-21, -98, 0, -111, 21, -98);
    body.fillStyle(0xd7d6d2, 0.92).fillCircle(0, -121, 17);
    body.fillStyle(0x111827, 1).fillEllipse(0, -136, 40, 16);
    body.fillStyle(0x374151, 1).fillRoundedRect(-18, -53, 15, 48, 6);
    body.fillStyle(0x374151, 1).fillRoundedRect(3, -53, 15, 48, 6);
    body.lineStyle(9, 0xd7d6d2, 1);
    body.lineBetween(-18, -92, -37, -62);
    body.lineBetween(18, -92, 37, -62);
    body.lineStyle(11, fighter.color, 1);
    body.lineBetween(-37, -62, -40, -43);
    body.lineBetween(37, -62, 40, -43);
    body.lineStyle(5, 0xf3f4f6, 0.68).lineBetween(-18, -48, 18, -48);
    body.setScale(fighter.facing, 1);
    body.setDepth(2);

    const name = this.add.text(0, -177, fighter.name, {
      fontFamily: 'Georgia, serif', fontSize: '19px', color: '#f9fafb',
      stroke: '#111827', strokeThickness: 5, fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(3);
    const prototypeTag = this.add.text(0, -157, 'PROTOTIPO', {
      fontSize: '9px', color: '#fbbf24', letterSpacing: 2,
      stroke: '#111827', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(3);
    container.add([aura, body, name, prototypeTag]);
    return { container, body, aura, name, prototypeTag };
  }

  private readPlayerIntent(): CombatIntent {
    const keys = this.keys;
    if (!keys) return { direction: 0, jumpPressed: false, attackPressed: false, guard: false, abilityPressed: false };
    const direction: -1 | 0 | 1 = keys.left.isDown === keys.right.isDown ? 0 : keys.left.isDown ? -1 : 1;
    return {
      direction,
      jumpPressed: Phaser.Input.Keyboard.JustDown(keys.jump) || Phaser.Input.Keyboard.JustDown(keys.jumpAlt),
      attackPressed: Phaser.Input.Keyboard.JustDown(keys.attack),
      guard: keys.guard.isDown,
      abilityPressed: Phaser.Input.Keyboard.JustDown(keys.ability) || Phaser.Input.Keyboard.JustDown(keys.abilityAlt),
    };
  }

  private applyIntent(fighter: CombatantRuntime, intent: CombatIntent, target: CombatantRuntime): void {
    fighter.guarding = intent.guard && fighter.stunRemainingMs <= 0 && fighter.dashRemainingMs <= 0;
    if (intent.attackPressed) beginBasicAttack(fighter);
    if (intent.abilityPressed) {
      const activation = activateSpecialAbility(fighter, target);
      if (!activation) return;
      if (activation.kind === 'projectile') {
        this.projectiles.push(activation.projectile);
        const projectileView = this.add.circle(activation.projectile.x, activation.projectile.y, 13,
          activation.projectile.color, 0.96).setStrokeStyle(3, 0xfff7ed, 0.72).setDepth(12);
        this.projectileViews.set(activation.projectile, projectileView);
      }
    }
  }

  private tickCombatTimers(deltaMs: number): void {
    if (!this.player || !this.opponent) return;
    for (const fighter of [this.player, this.opponent]) {
      fighter.stunRemainingMs = Math.max(0, fighter.stunRemainingMs - deltaMs);
      fighter.slowRemainingMs = Math.max(0, fighter.slowRemainingMs - deltaMs);
      if (fighter.slowRemainingMs === 0) fighter.slowMultiplier = 1;
      fighter.abilityCooldownMs = Math.max(0, fighter.abilityCooldownMs - deltaMs);
      tickAttack(fighter, deltaMs);
    }
  }

  private faceEachOther(): void {
    if (!this.player || !this.opponent) return;
    this.player.facing = this.opponent.x >= this.player.x ? 1 : -1;
    this.opponent.facing = this.player.x >= this.opponent.x ? 1 : -1;
    this.playerVisual?.body.setScale(this.player.facing, 1);
    this.opponentVisual?.body.setScale(this.opponent.facing, 1);
  }

  private resolveBasicAttacks(): void {
    if (!this.player || !this.opponent) return;
    this.resolveOneBasicAttack(this.player, this.opponent);
    this.resolveOneBasicAttack(this.opponent, this.player);
  }

  private resolveOneBasicAttack(attacker: CombatantRuntime, target: CombatantRuntime): void {
    if (!isAttackActive(attacker) || attacker.attackHitApplied ||
        !intersects(attackBounds(attacker), fighterBounds(target))) return;
    attacker.attackHitApplied = true;
    const result = applyCombatDamage(
      target,
      attacker.x,
      attacker.stats.attackDamage,
      BASIC_ATTACK.knockback,
      BASIC_ATTACK.stunMs,
    );
    this.addDamageToScore(attacker.side, result.healthLost);
    this.spawnImpact(target.x, target.footY - FIGHTER_HEIGHT * 0.65, target.color);
  }

  private resolveProjectiles(deltaSeconds: number): void {
    if (!this.player || !this.opponent) return;
    for (let index = this.projectiles.length - 1; index >= 0; index -= 1) {
      const projectile = this.projectiles[index];
      const view = this.projectileViews.get(projectile);
      if (!view || projectile.consumed) {
        this.removeProjectile(projectile, index);
        continue;
      }
      const step = Math.abs(projectile.velocityX * deltaSeconds);
      projectile.x += projectile.velocityX * deltaSeconds;
      projectile.remainingRange -= step;
      view.setPosition(projectile.x, projectile.y);
      view.setAlpha(this.reducedMotion ? 0.92 : 0.78 + Math.sin(this.visualTimeMs * 0.02) * 0.2);

      const target = projectile.owner === 'player' ? this.opponent : this.player;
      const projectileBounds = { left: projectile.x - 12, right: projectile.x + 12, top: projectile.y - 10, bottom: projectile.y + 10 };
      if (intersects(projectileBounds, fighterBounds(target))) {
        const result = applyCombatDamage(target, projectile.x - Math.sign(projectile.velocityX), projectile.damage, projectile.knockback, projectile.stunMs);
        this.addDamageToScore(projectile.owner, result.healthLost);
        this.spawnImpact(target.x, target.footY - 90, projectile.color);
        this.removeProjectile(projectile, index);
      } else if (projectile.remainingRange <= 0) {
        this.removeProjectile(projectile, index);
      }
    }
  }

  private removeProjectile(projectile: CombatProjectile, index: number): void {
    this.projectileViews.get(projectile)?.destroy();
    this.projectileViews.delete(projectile);
    this.projectiles.splice(index, 1);
  }

  private tryApplyDashSlow(dasher: CombatantRuntime, target: CombatantRuntime): void {
    if (dasher.ability.id !== 'lightning_dash') return;
    const ability = dasher.ability;
    if (Math.abs(dasher.x - target.x) <= ability.stopDistancePx + 20) {
      applyLightningSlow(target, ability.slowDurationMs, ability.slowMultiplier);
      this.spawnImpact((dasher.x + target.x) / 2, target.footY - 74, dasher.color);
    }
  }

  private updateVisuals(): void {
    if (!this.player || !this.opponent) return;
    for (const [fighter, visual] of [[this.player, this.playerVisual], [this.opponent, this.opponentVisual]] as const) {
      if (!visual) continue;
      visual.container.setPosition(fighter.x, fighter.footY);
      if (!this.reducedMotion) {
        const walking = Math.abs(fighter.velocityX) > 26 && fighter.grounded;
        visual.body.setY(walking ? Math.sin(this.visualTimeMs * 0.018) * 2 : 0);
        visual.aura.setAlpha(0.72 + Math.sin(this.visualTimeMs * 0.0018) * 0.2);
      }
      visual.body.setAlpha(fighter.stunRemainingMs > 0 && Math.floor(this.visualTimeMs / 70) % 2 === 0 ? 0.55 : 1);
    }
  }

  private spawnImpact(x: number, y: number, color: number): void {
    if (this.reducedMotion) return;
    const graphic = this.add.graphics().setPosition(x, y).setDepth(15);
    graphic.lineStyle(4, color, 0.96);
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = Math.PI * 2 * ray / 8;
      graphic.lineBetween(Math.cos(angle) * 8, Math.sin(angle) * 8,
        Math.cos(angle) * 34, Math.sin(angle) * 34);
    }
    graphic.strokeCircle(0, 0, 17);
    this.impacts.push({ graphic, ageMs: 0, durationMs: 260 });
  }

  private updateImpacts(deltaMs: number): void {
    for (let index = this.impacts.length - 1; index >= 0; index -= 1) {
      const impact = this.impacts[index];
      impact.ageMs += deltaMs;
      const progress = Math.min(1, impact.ageMs / impact.durationMs);
      impact.graphic.setScale(0.7 + progress * 0.8);
      impact.graphic.setAlpha(1 - progress);
      if (progress >= 1) {
        impact.graphic.destroy();
        this.impacts.splice(index, 1);
      }
    }
  }

  private addDamageToScore(side: 'player' | 'opponent', amount: number): void {
    if (side === 'player') this.playerDamageDealt += amount;
    else this.opponentDamageDealt += amount;
  }

  private resolveMatchEnd(): boolean {
    if (!this.player || !this.opponent || this.finished) return this.finished;
    const healthOutcome = resolveHealthOutcome(this.player.health, this.opponent.health);
    if (healthOutcome) {
      this.finish(healthOutcome, 'health-depleted');
      return true;
    }
    const timeOutcome = resolveTimeOutcome(this.player.health, this.opponent.health, this.remainingSeconds);
    if (timeOutcome) {
      this.finish(timeOutcome, 'time-expired');
      return true;
    }
    return false;
  }

  private finish(outcome: CombatResult['outcome'], reason: CombatResult['reason']): void {
    if (!this.player || !this.opponent || this.finished) return;
    this.finished = true;
    if (this.machine.transition('RESOLVING')) this.machine.transition('FINISHED');
    const result: CombatResult = {
      matchId: this.matchId,
      outcome,
      playerCharacter: this.player.name,
      opponentCharacter: this.opponent.name,
      durationSeconds: Math.max(0, Math.round(this.elapsedSeconds)),
      playerHealthRemaining: this.player.health,
      opponentHealthRemaining: this.opponent.health,
      playerDamageDealt: this.playerDamageDealt,
      opponentDamageDealt: this.opponentDamageDealt,
      difficulty: this.launch?.difficulty ?? 'NORMAL',
      reason,
      origin: this.launch?.preparation.origin ?? 'local-preview',
      persisted: false,
    };
    this.publishSnapshot();
    publishCombatFinished(result);
  }

  private publishSnapshot(): void {
    if (!this.player || !this.opponent) return;
    const snapshot: CombatSnapshot = {
      matchId: this.matchId,
      phase: this.machine.state,
      countdownSeconds: Math.ceil(this.countdownSeconds),
      remainingSeconds: Math.ceil(this.remainingSeconds),
      player: {
        name: this.player.name,
        health: this.player.health,
        maxHealth: this.player.stats.maxHealth,
        abilityLabel: this.player.ability.label,
        abilityCooldownMs: Math.ceil(this.player.abilityCooldownMs),
        abilityCooldownMsTotal: this.player.ability.cooldownMs,
      },
      opponent: {
        name: this.opponent.name,
        health: this.opponent.health,
        maxHealth: this.opponent.stats.maxHealth,
      },
    };
    publishCombatSnapshot(snapshot);
  }
}
