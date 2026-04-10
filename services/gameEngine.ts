import {
    GameState, PlayerStats, Enemy, Projectile,
    XPGem, Gold, Particle, Weapon, WeaponType, FloatingText, Summon, HealingStation
} from '../types';
import {
    COLORS, INITIAL_WEAPONS, PLAYER_BASE_STATS
} from '../constants';
import { audio } from './audioEngine';

export class GameEngine {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;

    state: GameState = GameState.MENU;

    // Game Objects
    player: { x: number; y: number; vx: number; vy: number };
    playerStats: PlayerStats;
    weapons: Weapon[];
    enemies: Enemy[] = [];
    projectiles: Projectile[] = [];
    xpGems: XPGem[] = [];
    goldItems: Gold[] = [];
    particles: Particle[] = [];
    floatingTexts: FloatingText[] = [];
    summons: Summon[] = [];
    lightningBolts: { x1: number, y1: number, x2: number, y2: number, life: number }[] = [];
    laserBeams: { x1: number, y1: number, x2: number, y2: number, life: number, color: string, width: number }[] = [];
    healingStations: HealingStation[] = [];
    timeFreezeTimer: number = 0;

    // Input
    keys: { [key: string]: boolean } = {};

    // Loop properties
    lastTime: number = 0;
    frameCount: number = 0;
    gameTime: number = 0; // in frames

    // Callbacks
    onLevelUp: (level: number) => void;
    onOpenStore: () => void;
    onGameOver: () => void;

    // Assets
    playerImage: HTMLImageElement;
    mapImage: HTMLImageElement;
    mapPattern: CanvasPattern | null = null;

    constructor(canvas: HTMLCanvasElement, onLevelUp: (l: number) => void, onOpenStore: () => void, onGameOver: () => void) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { alpha: false })!;
        this.onLevelUp = onLevelUp;
        this.onOpenStore = onOpenStore;
        this.onGameOver = onGameOver;

        // Init Player
        this.player = {
            x: canvas.width / 2,
            y: canvas.height / 2,
            vx: 0,
            vy: 0
        };

        this.playerImage = new Image();
        this.playerImage.src = '/player.png';

        this.mapImage = new Image();
        this.mapImage.src = '/map.png';
        this.mapImage.onload = () => {
            this.mapPattern = this.ctx.createPattern(this.mapImage, 'repeat');
        };

        this.playerStats = { ...PLAYER_BASE_STATS };
        this.weapons = JSON.parse(JSON.stringify(INITIAL_WEAPONS));

        // Bind Input
        window.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;
            if (e.key.toLowerCase() === 'b' && this.state === GameState.PLAYING) {
                this.pauseStore();
            }
        });
        window.addEventListener('keyup', (e) => this.keys[e.key.toLowerCase()] = false);
    }

    start() {
        this.state = GameState.PLAYING;
        this.loop(0);
    }

    pause() {
        if (this.state === GameState.PLAYING) {
            this.state = GameState.PAUSED_UPGRADE;
        }
    }

    pauseStore() {
        if (this.state === GameState.PLAYING) {
            this.state = GameState.PAUSED_STORE;
            this.onOpenStore();
        }
    }

    resume() {
        if (this.state === GameState.PAUSED_UPGRADE || this.state === GameState.PAUSED_STORE) {
            this.state = GameState.PLAYING;
            this.lastTime = performance.now();
            this.loop(this.lastTime);
        }
    }

    reset() {
        const carryOverGold = this.playerStats ? this.playerStats.gold : 0;

        this.enemies = [];
        this.projectiles = [];
        this.xpGems = [];
        this.goldItems = [];
        this.particles = [];
        this.floatingTexts = [];
        this.summons = [];
        this.lightningBolts = [];
        this.healingStations = [];
        this.playerStats = { ...PLAYER_BASE_STATS };
        this.playerStats.gold = carryOverGold;
        this.weapons = JSON.parse(JSON.stringify(INITIAL_WEAPONS));
        this.player = { x: this.canvas.width / 2, y: this.canvas.height / 2, vx: 0, vy: 0 };
        this.gameTime = 0;
        this.state = GameState.PLAYING;
        for (let i = 0; i < 3; i++) this.spawnHealingStation();
        this.loop(0);
    }

    spawnHealingStation() {
        const angle = Math.random() * Math.PI * 2;
        const r = Math.random() * 800 + 400; // spawn between 400 and 1200 away
        const x = this.player.x + Math.cos(angle) * r;
        const y = this.player.y + Math.sin(angle) * r;

        this.healingStations.push({
            id: Math.random().toString(36).substring(2, 9),
            x, y,
            radius: 40,
            healAmount: 50,
            cooldownTimer: 0,
            maxCooldown: 1200 // 20 seconds
        });
    }

    spawnEnemy() {
        if (this.enemies.length >= 800) return;

        // Difficulty scaling - balanced spawn rate
        const spawnRate = Math.max(15, 90 - Math.floor(this.gameTime / 300));

        if (this.gameTime % spawnRate === 0) {
            const spawnCount = 1 + Math.floor(this.gameTime / 3600);
            for (let i = 0; i < spawnCount; i++) {
                const angle = Math.random() * Math.PI * 2;
                // Spawn just outside screen
                const r = Math.max(this.canvas.width, this.canvas.height) / 2 + 100;
                const x = this.player.x + Math.cos(angle) * r;
                const y = this.player.y + Math.sin(angle) * r;

                const isElite = Math.random() < 0.05 + (this.gameTime / 15000);

                let type: Enemy['type'] = 'BUG';
                let hp = 10 + (this.gameTime / 300);
                let speed = 1.0; // Fixed base speed, unlinked from gameTime/player speed
                let color = COLORS.enemyBug;
                let radius = 10;
                let damage = 5 + (this.gameTime / 2000);

                if (this.gameTime > 10800 && Math.random() < 0.01) {
                    type = 'KERNEL';
                    hp *= 20;
                    speed *= 0.45;
                    color = COLORS.enemyKernel;
                    radius = 40;
                    damage *= 5;
                } else if (isElite) {
                    type = 'LEAK';
                    hp *= 3;
                    speed *= 1.15;
                    color = COLORS.enemyLeak;
                    radius = 15;
                    damage *= 2;
                } else if (this.gameTime > 1800 && Math.random() < 0.15) {
                    type = 'BLOAT';
                    hp *= 6;
                    speed *= 0.6;
                    color = COLORS.enemyBloat;
                    radius = 22;
                    damage *= 3;
                }

                this.enemies.push({
                    id: Math.random().toString(36).substr(2, 9),
                    x, y, type, hp, maxHp: hp, speed, damage, radius, color
                });
            }
        }
    }

    spawnXP(x: number, y: number, value: number) {
        this.xpGems.push({
            id: Math.random().toString(),
            x, y, value,
            radius: 4,
            color: value > 5 ? COLORS.xpRare : COLORS.xpCommon
        });
    }

    spawnGold(x: number, y: number, value: number) {
        this.goldItems.push({
            id: Math.random().toString(),
            x, y, value,
            radius: 5,
            color: COLORS.gold
        });
    }

    spawnText(x: number, y: number, text: string, color: string) {
        this.floatingTexts.push({
            id: Math.random().toString(),
            x, y, text, life: 60, color
        });
    }

    spawnParticle(x: number, y: number, color: string, count: number) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 2 + 1;
            this.particles.push({
                id: Math.random().toString(),
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 30 + Math.random() * 20,
                maxLife: 50,
                color,
                size: Math.random() * 3 + 1
            });
        }
    }

    update(dt: number) {
        if (this.state !== GameState.PLAYING) return;
        this.gameTime++;
        if (this.timeFreezeTimer > 0) this.timeFreezeTimer--;

        // --- Player Movement ---
        const speed = this.playerStats.speed;
        let dx = 0;
        let dy = 0;

        if (this.keys['w'] || this.keys['arrowup']) dy -= 1;
        if (this.keys['s'] || this.keys['arrowdown']) dy += 1;
        if (this.keys['a'] || this.keys['arrowleft']) dx -= 1;
        if (this.keys['d'] || this.keys['arrowright']) dx += 1;

        if (dx !== 0 || dy !== 0) {
            const mag = Math.sqrt(dx * dx + dy * dy);
            this.player.x += (dx / mag) * speed;
            this.player.y += (dy / mag) * speed;
        }

        // --- Weapons & Auto Fire ---
        this.weapons.forEach(weapon => {
            // Blaster is always active and doesn't follow the active/cooldown cycle
            if (weapon.type === WeaponType.BLASTER) {
                weapon.isActive = true;
                weapon.cooldownTimer--;
                if (weapon.cooldownTimer <= 0) {
                    // Find nearest enemy
                    let nearest = null;
                    let minDist = Infinity;
                    for (const e of this.enemies) {
                        const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                        if (d < minDist) { minDist = d; nearest = e; }
                    }

                    if (nearest && minDist < 400) { // Range check
                        const angle = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
                        this.projectiles.push({
                            id: Math.random().toString(),
                            x: this.player.x,
                            y: this.player.y,
                            vx: Math.cos(angle) * weapon.speed,
                            vy: Math.sin(angle) * weapon.speed,
                            damage: weapon.damage,
                            duration: 60,
                            radius: 5,
                            color: COLORS.projectile,
                            pierce: 1
                        });
                        audio.playShoot();
                        weapon.cooldownTimer = weapon.cooldown; // Uses dynamic cooldown instead of fixed 30
                    }
                }
                return;
            }

            if (weapon.isActive) {
                weapon.activeTimer--;
                if (weapon.activeTimer <= 0) {
                    weapon.isActive = false;
                    weapon.cooldownTimer = weapon.cooldown;
                    // Special cleanup for orbitals
                    if ([WeaponType.ORBITAL, WeaponType.SAW_BLADES, WeaponType.SPINNING_BLADES, WeaponType.FLOATING_SWORDS, WeaponType.HOLY_SHIELD, WeaponType.FIRE_RING, WeaponType.ICE_BARRIER, WeaponType.THUNDER_ORBIT, WeaponType.DARK_SOULS].includes(weapon.type)) {
                        this.projectiles = this.projectiles.filter(p => !p.id.startsWith('orb_' + weapon.id));
                    }
                } else {
                    // Fire logic while active
                    weapon.cooldownTimer--; // This is the internal fire rate cooldown
                    if (weapon.cooldownTimer <= 0) {
                        // FIRE!
                        if ([WeaponType.ORBITAL, WeaponType.SAW_BLADES, WeaponType.SPINNING_BLADES, WeaponType.FLOATING_SWORDS, WeaponType.HOLY_SHIELD, WeaponType.FIRE_RING, WeaponType.ICE_BARRIER, WeaponType.THUNDER_ORBIT, WeaponType.DARK_SOULS].includes(weapon.type)) {
                            if (this.projectiles.filter(p => p.id.startsWith('orb_' + weapon.id)).length < weapon.count) {
                                for (let i = 0; i < weapon.count; i++) {
                                    let color = '#00ffff';
                                    let radius = 8;
                                    let knockback = weapon.knockback || 0;

                                    if (weapon.type === WeaponType.SAW_BLADES) { color = '#ff4400'; radius = 12; knockback += 0.5; }
                                    if (weapon.type === WeaponType.SPINNING_BLADES) { color = '#cccccc'; radius = 10; knockback += 3; }
                                    if (weapon.type === WeaponType.FIRE_RING) { color = '#ff6600'; radius = 15; }
                                    if (weapon.type === WeaponType.HOLY_SHIELD) { color = '#ffffaa'; radius = 14; knockback += 4; }
                                    if (weapon.type === WeaponType.ICE_BARRIER) { color = '#aaffff'; radius = 12; }
                                    if (weapon.type === WeaponType.DARK_SOULS) { color = '#440022'; radius = 8; }
                                    if (weapon.type === WeaponType.THUNDER_ORBIT) { color = '#ffff00'; radius = 6; knockback += 1; }
                                    if (weapon.type === WeaponType.FLOATING_SWORDS) { color = '#ffffff'; radius = 10; knockback += 2; }

                                    this.projectiles.push({
                                        id: 'orb_' + weapon.id + '_' + i,
                                        x: 0, y: 0, vx: 0, vy: 0,
                                        damage: weapon.damage,
                                        duration: 999999, // Infinite until weapon deactivates
                                        radius, color,
                                        pierce: 9999,
                                        knockback
                                    });
                                }
                                audio.playShoot();
                            }
                        } else if (weapon.type === WeaponType.NOVA) {
                            this.spawnParticle(this.player.x, this.player.y, '#ff00ff', 20);
                            this.enemies.forEach(e => {
                                const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (dist < 150 * weapon.area) {
                                    const isCrit = Math.random() < weapon.critChance;
                                    const dmg = isCrit ? weapon.damage * weapon.critMultiplier : weapon.damage;
                                    e.hp -= dmg;
                                    this.spawnText(e.x, e.y, Math.floor(dmg).toString(), isCrit ? '#ff0' : '#fff');
                                }
                            });
                            audio.playShoot();
                            weapon.cooldownTimer = 60;
                        } else if (weapon.type === WeaponType.KNIVES || weapon.type === WeaponType.SHADOW_DAGGER) {
                            let nearest = null;
                            let minDist = Infinity;
                            for (const e of this.enemies) {
                                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (d < minDist) { minDist = d; nearest = e; }
                            }

                            for (let i = 0; i < weapon.count; i++) {
                                const angle = nearest
                                    ? Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x) + (Math.random() - 0.5) * 0.5
                                    : Math.random() * Math.PI * 2;
                                this.projectiles.push({
                                    id: (weapon.type === WeaponType.SHADOW_DAGGER ? 'shadow_' : 'knife_') + Math.random().toString(),
                                    x: this.player.x,
                                    y: this.player.y,
                                    vx: Math.cos(angle) * weapon.speed,
                                    vy: Math.sin(angle) * weapon.speed,
                                    damage: weapon.damage,
                                    duration: 120,
                                    radius: 4,
                                    color: weapon.type === WeaponType.SHADOW_DAGGER ? '#440044' : '#cccccc',
                                    pierce: weapon.type === WeaponType.SHADOW_DAGGER ? 99 : weapon.pierce // Shadow daggers fade through everything
                                });
                            }
                            audio.playShoot();
                            weapon.cooldownTimer = 40;
                        } else if (weapon.type === WeaponType.ICE_SHARDS) {
                            for (let i = 0; i < weapon.count; i++) {
                                const angle = (this.gameTime / 10) + (i * Math.PI * 2 / weapon.count);
                                this.projectiles.push({
                                    id: 'ice_' + Math.random().toString(),
                                    x: this.player.x,
                                    y: this.player.y,
                                    vx: Math.cos(angle) * weapon.speed,
                                    vy: Math.sin(angle) * weapon.speed,
                                    damage: weapon.damage,
                                    duration: 100,
                                    radius: 5,
                                    color: '#00ffff',
                                    pierce: 2
                                });
                            }
                            audio.playShoot();
                            weapon.cooldownTimer = 60;
                        } else if (weapon.type === WeaponType.POISON_DART) {
                            let nearest = null;
                            let minDist = Infinity;
                            for (const e of this.enemies) {
                                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (d < minDist) { minDist = d; nearest = e; }
                            }
                            if (nearest) {
                                const angle = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
                                this.projectiles.push({
                                    id: 'poison_' + Math.random().toString(),
                                    x: this.player.x,
                                    y: this.player.y,
                                    vx: Math.cos(angle) * weapon.speed,
                                    vy: Math.sin(angle) * weapon.speed,
                                    damage: weapon.damage,
                                    duration: 150,
                                    radius: 3,
                                    color: '#00ff00',
                                    pierce: 1
                                });
                            }
                            audio.playShoot();
                            weapon.cooldownTimer = 45;
                        } else if (weapon.type === WeaponType.BOOMERANG) {
                            let nearest = null;
                            let minDist = Infinity;
                            for (const e of this.enemies) {
                                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (d < minDist) { minDist = d; nearest = e; }
                            }

                            const angle = nearest
                                ? Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x)
                                : Math.random() * Math.PI * 2;

                            this.projectiles.push({
                                id: 'boomerang_' + Math.random().toString(),
                                x: this.player.x,
                                y: this.player.y,
                                vx: Math.cos(angle) * weapon.speed,
                                vy: Math.sin(angle) * weapon.speed,
                                damage: weapon.damage,
                                duration: 200,
                                radius: 7,
                                color: '#ffff00',
                                pierce: 99
                            });
                            audio.playShoot();
                            weapon.cooldownTimer = 100;
                        } else if (weapon.type === WeaponType.ROCKET) {
                            let nearest = null;
                            let minDist = Infinity;
                            for (const e of this.enemies) {
                                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (d < minDist) { minDist = d; nearest = e; }
                            }
                            if (nearest) {
                                const angle = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
                                this.projectiles.push({
                                    id: 'rocket_' + Math.random().toString(),
                                    x: this.player.x,
                                    y: this.player.y,
                                    vx: Math.cos(angle) * weapon.speed,
                                    vy: Math.sin(angle) * weapon.speed,
                                    damage: weapon.damage,
                                    duration: 120,
                                    radius: 8,
                                    color: '#ff4400',
                                    pierce: 1
                                });
                            }
                            audio.playShoot();
                            weapon.cooldownTimer = 120;
                        } else if (weapon.type === WeaponType.BONE_THROW) {
                            const angle = Math.random() * Math.PI * 2;
                            this.projectiles.push({
                                id: 'bone_' + Math.random().toString(),
                                x: this.player.x,
                                y: this.player.y,
                                vx: Math.cos(angle) * weapon.speed,
                                vy: Math.sin(angle) * weapon.speed,
                                damage: weapon.damage,
                                duration: 300,
                                radius: 6,
                                color: '#ffffff',
                                pierce: 3
                            });
                            audio.playShoot();
                            weapon.cooldownTimer = 80;
                        } else if (weapon.type === WeaponType.EXPLOSIVE_ARROW) {
                            let nearest = null;
                            let minDist = Infinity;
                            for (const e of this.enemies) {
                                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (d < minDist) { minDist = d; nearest = e; }
                            }
                            if (nearest) {
                                const angle = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
                                this.projectiles.push({
                                    id: 'arrow_' + Math.random().toString(),
                                    x: this.player.x,
                                    y: this.player.y,
                                    vx: Math.cos(angle) * weapon.speed,
                                    vy: Math.sin(angle) * weapon.speed,
                                    damage: weapon.damage,
                                    duration: 100,
                                    radius: 4,
                                    color: '#ffaa00',
                                    pierce: 1
                                });
                            }
                            audio.playShoot();
                            weapon.cooldownTimer = 70;
                        } else if (weapon.type === WeaponType.RICOCHET_BULLET) {
                            const angle = Math.random() * Math.PI * 2;
                            this.projectiles.push({
                                id: 'ricochet_' + Math.random().toString(),
                                x: this.player.x,
                                y: this.player.y,
                                vx: Math.cos(angle) * weapon.speed,
                                vy: Math.sin(angle) * weapon.speed,
                                damage: weapon.damage,
                                duration: 200,
                                radius: 3,
                                color: '#00ffcc',
                                pierce: 5
                            });
                            audio.playShoot();
                            weapon.cooldownTimer = 30;
                        } else if (weapon.type === WeaponType.MAGIC_MISSILE) {
                            let nearest = null;
                            let minDist = Infinity;
                            for (const e of this.enemies) {
                                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (d < minDist) { minDist = d; nearest = e; }
                            }
                            if (nearest) {
                                const angle = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
                                this.projectiles.push({
                                    id: 'homing_' + Math.random().toString(),
                                    x: this.player.x,
                                    y: this.player.y,
                                    vx: Math.cos(angle) * weapon.speed,
                                    vy: Math.sin(angle) * weapon.speed,
                                    damage: weapon.damage,
                                    duration: 180,
                                    radius: 6,
                                    color: '#aa00ff',
                                    pierce: 1
                                });
                            }
                            audio.playShoot();
                            weapon.cooldownTimer = 50;
                        } else if (weapon.type === WeaponType.FIREBALL) {
                            let nearest = null;
                            let minDist = Infinity;
                            for (const e of this.enemies) {
                                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (d < minDist) { minDist = d; nearest = e; }
                            }
                            if (nearest) {
                                const angle = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
                                this.projectiles.push({
                                    id: 'fireball_' + Math.random().toString(),
                                    x: this.player.x,
                                    y: this.player.y,
                                    vx: Math.cos(angle) * weapon.speed,
                                    vy: Math.sin(angle) * weapon.speed,
                                    damage: weapon.damage,
                                    duration: 120,
                                    radius: 10,
                                    color: '#ff6600',
                                    pierce: 1
                                });
                            }
                            audio.playShoot();
                            weapon.cooldownTimer = 80;
                        } else if (weapon.type.startsWith('AURA_') || weapon.type.endsWith('_AURA') || weapon.type === WeaponType.RADIATION_ZONE || weapon.type === WeaponType.GRAVITY_FIELD || weapon.type === WeaponType.BLOOD_SIPHON || weapon.type === WeaponType.ELECTRIC_STORM) {
                            const radius = 120 * weapon.area;
                            this.enemies.forEach(e => {
                                const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (dist < radius) {
                                    let dmg = weapon.damage / 60; // Base continuous damage for some auras

                                    if (weapon.type === WeaponType.AURA_POISON) {
                                        e.poisonTimer = 300; // 5 seconds of lingering poison
                                        e.poisonDamage = dmg * (weapon.dotMult || 1);
                                        dmg = 0; // The aura itself doesn't deal burst damage
                                    } else if (weapon.type === WeaponType.FROST_AURA) {
                                        // Slow based on debuffMult
                                        e.speed *= (1 - (0.02 * (weapon.debuffMult || 1)));
                                    } else if (weapon.type === WeaponType.GRAVITY_FIELD) {
                                        const angle = Math.atan2(this.player.y - e.y, this.player.x - e.x);
                                        const force = 0.5 * (weapon.pullForce || 1);
                                        e.x += Math.cos(angle) * force;
                                        e.y += Math.sin(angle) * force;
                                    } else if (weapon.type === WeaponType.BLOOD_SIPHON) {
                                        const healAmount = (dmg * 0.1) * (weapon.pullForce || 1);
                                        this.playerStats.hp = Math.min(this.playerStats.maxHp, this.playerStats.hp + healAmount);
                                    } else if (weapon.type === WeaponType.ELECTRIC_STORM) {
                                        dmg = 0;
                                        if (Math.random() < 0.05) {
                                            e.hp -= weapon.damage * 2; // Burst hit
                                            this.spawnText(e.x, e.y, Math.floor(weapon.damage * 2).toString(), '#00ffff');
                                            this.lightningBolts.push({ x1: this.player.x, y1: this.player.y, x2: e.x, y2: e.y, life: 10 });
                                            if (Math.random() < 0.2) audio.playHit();
                                        }
                                    } else if (weapon.type === WeaponType.RADIATION_ZONE) {
                                        dmg = dmg * (weapon.dotMult || 1);
                                        e.speed *= (1 - (0.01 * (weapon.debuffMult || 1))); // Slight sickness slow
                                    } else if (weapon.type === WeaponType.CORRUPTION_AURA) {
                                        e.corruptionTimer = 60; // 1 second linger
                                        e.corruptionMult = 1 + (0.5 * (weapon.debuffMult || 1)); // 50% more dmg taken
                                    } else if (weapon.type === WeaponType.AURA_FIRE) {
                                        dmg = dmg * 1.5; // Classic high melting radiance
                                    }

                                    if (dmg > 0) {
                                        // Apply corruption debuff if the enemy is afflicted
                                        if (e.corruptionMult && e.corruptionTimer && e.corruptionTimer > 0) {
                                            dmg *= e.corruptionMult;
                                        }
                                        e.hp -= dmg;
                                        if (Math.random() < 0.05) {
                                            this.spawnParticle(e.x, e.y, '#ffffff', 1);
                                            // Show floating text occasionally for aura ticks
                                            if (Math.random() < 0.1) {
                                                this.spawnText(e.x, e.y - 10, Math.floor(dmg * 60).toString(), '#ff4400');
                                            }
                                        }
                                    }
                                }
                            });
                            weapon.cooldownTimer = 1;
                        } else if (weapon.type === WeaponType.WOLF_PET || weapon.type === WeaponType.SKELETON_ARMY || weapon.type === WeaponType.TURRET_DRONE || weapon.type === WeaponType.FLAME_SPIRIT || weapon.type === WeaponType.ICE_GOLEM || weapon.type === WeaponType.GHOST_COMPANION || weapon.type === WeaponType.MINI_MAGE || weapon.type === WeaponType.SNIPER_DRONE) {
                            if (this.summons.filter(s => s.type === weapon.type).length < weapon.count) {
                                this.summons.push({
                                    id: Math.random().toString(),
                                    x: this.player.x + (Math.random() - 0.5) * 50,
                                    y: this.player.y + (Math.random() - 0.5) * 50,
                                    type: weapon.type,
                                    hp: 100,
                                    maxHp: 100,
                                    damage: weapon.damage,
                                    speed: 2,
                                    radius: 10
                                });
                            }
                            weapon.cooldownTimer = 300;
                        } else if (weapon.type === WeaponType.LIGHTNING || weapon.type === WeaponType.CHAIN_LIGHTNING_BEAM) {
                            // Lightning logic: chain between enemies

                            let currentSource = { x: this.player.x, y: this.player.y };
                            let hitEnemies = new Set<string>();
                            let chainCount = (weapon.chainCount || 3) + Math.floor(weapon.area); // Base + upgrades

                            for (let i = 0; i < chainCount; i++) {
                                let nearest = null;
                                let minDist = Infinity;
                                for (const e of this.enemies) {
                                    if (hitEnemies.has(e.id)) continue;
                                    const d = Math.hypot(e.x - currentSource.x, e.y - currentSource.y);
                                    if (d < minDist && d < 300) {
                                        minDist = d;
                                        nearest = e;
                                    }
                                }

                                if (nearest) {
                                    hitEnemies.add(nearest.id);
                                    nearest.hp -= weapon.damage;
                                    this.spawnText(nearest.x, nearest.y, Math.floor(weapon.damage).toString(), '#00ffff');

                                    // Add visual bolt
                                    this.lightningBolts.push({
                                        x1: currentSource.x,
                                        y1: currentSource.y,
                                        x2: nearest.x,
                                        y2: nearest.y,
                                        life: 10
                                    });

                                    currentSource = { x: nearest.x, y: nearest.y };
                                } else {
                                    break;
                                }
                            }
                            weapon.cooldownTimer = 90;
                        } else if (weapon.type === WeaponType.LASER) {
                            // Find nearest enemies to shoot lasers at
                            const targets = Array.from(this.enemies)
                                .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))
                                .slice(0, weapon.count);

                            targets.forEach(e => {
                                const angle = Math.atan2(e.y - this.player.y, e.x - this.player.x);
                                const length = 1000; // shoots off screen
                                const endX = this.player.x + Math.cos(angle) * length;
                                const endY = this.player.y + Math.sin(angle) * length;

                                this.laserBeams.push({
                                    x1: this.player.x,
                                    y1: this.player.y,
                                    x2: endX,
                                    y2: endY,
                                    life: 10,
                                    color: '#ff0033',
                                    width: 3 * weapon.area
                                });

                                // Instantly damage enemies intersecting the line
                                this.enemies.forEach(otherEnemy => {
                                    // Distance from point (enemy) to line (laser)
                                    const dist = Math.abs((endY - this.player.y) * otherEnemy.x - (endX - this.player.x) * otherEnemy.y + endX * this.player.y - endY * this.player.x) / length;

                                    // Check if enemy is in the direction of the laser
                                    const dot = (otherEnemy.x - this.player.x) * (endX - this.player.x) + (otherEnemy.y - this.player.y) * (endY - this.player.y);

                                    if (dist < otherEnemy.radius + 15 && dot > 0) {
                                        otherEnemy.hp -= weapon.damage * 2; // Lasers do solid burst damage
                                        this.spawnParticle(otherEnemy.x, otherEnemy.y, '#ff0033', 3);
                                    }
                                });
                            });
                            if (targets.length > 0) audio.playHit(); // Using hit sound as sharp zap
                            weapon.cooldownTimer = weapon.cooldown;
                        } else if (weapon.type === WeaponType.FROST_BEAM || weapon.type === WeaponType.DEATH_RAY) {
                            // Continuous tracking beams
                            const nearest = Array.from(this.enemies)
                                .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0];

                            if (nearest) {
                                const angle = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
                                const length = 1000;
                                const endX = this.player.x + Math.cos(angle) * length;
                                const endY = this.player.y + Math.sin(angle) * length;

                                const isFrost = weapon.type === WeaponType.FROST_BEAM;
                                this.laserBeams.push({
                                    x1: this.player.x,
                                    y1: this.player.y,
                                    x2: endX,
                                    y2: endY,
                                    life: 15,
                                    color: isFrost ? '#00ffff' : '#ff00ff',
                                    width: (isFrost ? 4 : 6) * (weapon.beamWidth || 1)
                                });

                                // Hit logic
                                this.enemies.forEach(otherEnemy => {
                                    const dist = Math.abs((endY - this.player.y) * otherEnemy.x - (endX - this.player.x) * otherEnemy.y + endX * this.player.y - endY * this.player.x) / length;
                                    const dot = (otherEnemy.x - this.player.x) * (endX - this.player.x) + (otherEnemy.y - this.player.y) * (endY - this.player.y);

                                    // Thickness hit box
                                    if (dist < otherEnemy.radius + (20 * (weapon.beamWidth || 1)) && dot > 0) {
                                        if (isFrost) {
                                            otherEnemy.freezeTimer = 60; // Complete stop for 1 second
                                            otherEnemy.hp -= weapon.damage / 30; // low damage
                                        } else {
                                            otherEnemy.deathRayStacks = (otherEnemy.deathRayStacks || 0) + 1;
                                            otherEnemy.deathRayTimer = 30; // decays if beam moves off
                                            // Ramps up rapidly
                                            const rampDmg = weapon.damage + (otherEnemy.deathRayStacks * 0.5);
                                            otherEnemy.hp -= rampDmg / 30;
                                            if (Math.random() < 0.1) this.spawnText(otherEnemy.x, otherEnemy.y, Math.floor(rampDmg).toString(), '#ff00ff');
                                        }
                                        this.spawnParticle(otherEnemy.x, otherEnemy.y, isFrost ? '#00ffff' : '#ff00ff', 1);
                                    }
                                });
                                if (!isFrost && weapon.cooldownTimer % 10 === 0) audio.playHit();
                            }
                            weapon.cooldownTimer = 2; // Continuous application
                        } else if (weapon.type === WeaponType.FLAME_THROWER || weapon.type === WeaponType.SONIC_WAVE) {
                            // Cone based attacks
                            const nearest = Array.from(this.enemies)
                                .sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0];

                            const isFlame = weapon.type === WeaponType.FLAME_THROWER;
                            if (nearest) {
                                const baseAngle = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
                                const spread = (isFlame ? 0.5 : 1.2) * (weapon.beamWidth || 1); // Radians
                                const range = isFlame ? 250 : 350;

                                // Visual particles forming a cone
                                for (let p = 0; p < 15; p++) {
                                    const particleAngle = baseAngle + (Math.random() - 0.5) * spread;
                                    const particleDist = Math.random() * range;
                                    this.particles.push({
                                        id: 'cone_' + Math.random(),
                                        x: this.player.x + Math.cos(particleAngle) * particleDist,
                                        y: this.player.y + Math.sin(particleAngle) * particleDist,
                                        vx: Math.cos(particleAngle) * (isFlame ? 4 : 8),
                                        vy: Math.sin(particleAngle) * (isFlame ? 4 : 8),
                                        life: isFlame ? 20 : 10,
                                        maxLife: isFlame ? 20 : 10,
                                        color: isFlame ? (Math.random() > 0.5 ? '#ff4400' : '#ffff00') : '#aaffff',
                                        size: isFlame ? 4 : 2
                                    });
                                }

                                this.enemies.forEach(e => {
                                    const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                    if (d < range) {
                                        const angleToEnemy = Math.atan2(e.y - this.player.y, e.x - this.player.x);
                                        // Normalize angle difference
                                        let diff = Math.abs(angleToEnemy - baseAngle);
                                        if (diff > Math.PI) diff = 2 * Math.PI - diff;

                                        if (diff < spread / 2) {
                                            if (isFlame) {
                                                e.burnTimer = 180;
                                                e.burnDamage = (weapon.damage * (weapon.dotMult || 1)) / 30;
                                                e.hp -= weapon.damage / 30; // instant
                                            } else {
                                                // Sonic Wave: Massive push
                                                e.hp -= weapon.damage;
                                                e.x += Math.cos(angleToEnemy) * 10;
                                                e.y += Math.sin(angleToEnemy) * 10;
                                            }
                                        }
                                    }
                                });
                                if (!isFlame) audio.playHit();
                            }
                            weapon.cooldownTimer = isFlame ? 2 : 60;
                        } else if (weapon.type === WeaponType.ORBITAL_STRIKE || weapon.type === WeaponType.METEOR || weapon.type === WeaponType.NUCLEAR_PULSE || weapon.type === WeaponType.GRENADE) {
                            for (let i = 0; i < weapon.count; i++) {
                                let ex = this.player.x;
                                let ey = this.player.y;

                                if (weapon.type === WeaponType.NUCLEAR_PULSE) {
                                    // Nuclear pulse always centers on player
                                    ex = this.player.x;
                                    ey = this.player.y;
                                } else {
                                    // Grenades and Orbital Strikes seek out an actual enemy
                                    if (this.enemies.length > 0) {
                                        // Pick a random enemy on screen to hurl the explosive at
                                        const targetIndex = Math.floor(Math.random() * this.enemies.length);
                                        const target = this.enemies[targetIndex];
                                        ex = target.x + (Math.random() - 0.5) * 40;
                                        ey = target.y + (Math.random() - 0.5) * 40;
                                    } else {
                                        // Fallback if no enemies
                                        const angle = Math.random() * Math.PI * 2;
                                        const dist = Math.random() * 300;
                                        ex = this.player.x + Math.cos(angle) * dist;
                                        ey = this.player.y + Math.sin(angle) * dist;
                                    }
                                }

                                this.spawnParticle(ex, ey, '#ffaa00', 40);
                                this.spawnParticle(ex, ey, '#ff0000', 20); // Extra red particles

                                const explosionRadius = 150 * weapon.area;

                                this.enemies.forEach(e => {
                                    if (Math.hypot(e.x - ex, e.y - ey) < explosionRadius) {
                                        e.hp -= weapon.damage * 4; // Massive explosion damage
                                        this.spawnText(e.x, e.y, Math.floor(weapon.damage * 4).toString(), '#ffaa00');
                                    }
                                });
                            }
                            audio.playShoot(); // Can optionally be an explosion sound
                            weapon.cooldownTimer = weapon.cooldown;
                        } else if (weapon.type === WeaponType.TIME_FREEZE) {
                            this.timeFreezeTimer = 180; // 3 seconds freeze
                            this.spawnText(this.player.x, this.player.y - 40, 'TIME FREEZE', '#00ffff');
                            audio.playXp(); // play sound indicating ability
                            weapon.cooldownTimer = 600; // 10s cooldown
                        } else if (weapon.type === WeaponType.BLACK_HOLE) {
                            const cx = this.player.x + (Math.random() - 0.5) * 300;
                            const cy = this.player.y + (Math.random() - 0.5) * 300;
                            this.projectiles.push({
                                id: 'blackhole_' + Math.random().toString(),
                                x: cx, y: cy, vx: 0, vy: 0,
                                damage: weapon.damage,
                                duration: 300, // 5 seconds
                                radius: 40 * weapon.area,
                                color: '#110033', // dark purple
                                pierce: 9999
                            });
                            weapon.cooldownTimer = 400;
                        } else if (weapon.type === WeaponType.KNOCKBACK_WAVE) {
                            this.spawnParticle(this.player.x, this.player.y, '#ffffff', 30);
                            this.enemies.forEach(e => {
                                const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (dist < 200 * weapon.area) {
                                    const angle = Math.atan2(e.y - this.player.y, e.x - this.player.x);
                                    e.x += Math.cos(angle) * 150; // massive pushback
                                    e.y += Math.sin(angle) * 150;
                                    e.hp -= weapon.damage;
                                    this.spawnText(e.x, e.y, Math.floor(weapon.damage).toString(), '#ffffff');
                                }
                            });
                            audio.playShoot();
                            weapon.cooldownTimer = 180;
                        } else if (weapon.type === WeaponType.TELEPORT_SLASH) {
                            let nearest = null;
                            let minDist = Infinity;
                            for (const e of this.enemies) {
                                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (d < minDist) { minDist = d; nearest = e; }
                            }
                            if (nearest) {
                                // Trail particles before teleport
                                this.spawnParticle(this.player.x, this.player.y, '#00ffff', 15);
                                // Teleport
                                this.player.x = nearest.x + (Math.random() - 0.5) * 40;
                                this.player.y = nearest.y + (Math.random() - 0.5) * 40;
                                // Slash damages everything nearby
                                this.enemies.forEach(e => {
                                    const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                    if (dist < 100 * weapon.area) {
                                        e.hp -= weapon.damage * 3;
                                        this.spawnText(e.x, e.y, Math.floor(weapon.damage * 3).toString(), '#00ffff');
                                    }
                                });
                                this.spawnParticle(this.player.x, this.player.y, '#00ffff', 20);
                                audio.playHit();
                            }
                            weapon.cooldownTimer = 150;
                        } else if (weapon.type === WeaponType.MINE) {
                            for (let i = 0; i < weapon.count; i++) {
                                this.projectiles.push({
                                    id: 'mine_' + Math.random().toString(),
                                    x: this.player.x + (Math.random() - 0.5) * 80,
                                    y: this.player.y + (Math.random() - 0.5) * 80,
                                    vx: 0,
                                    vy: 0,
                                    damage: weapon.damage,
                                    duration: weapon.duration || 600,
                                    radius: 10 * weapon.area,
                                    color: '#ff2200',
                                    pierce: 1
                                });
                            }
                            weapon.cooldownTimer = weapon.cooldown;
                        } else if (weapon.type === WeaponType.THUNDER_STRIKE) {
                            for (let i = 0; i < weapon.count; i++) {
                                if (this.enemies.length > 0) {
                                    const targetIndex = Math.floor(Math.random() * this.enemies.length);
                                    const target = this.enemies[targetIndex];
                                    target.hp -= weapon.damage * 4;
                                    target.freezeTimer = 120; // Stun 2s
                                    this.spawnText(target.x, target.y, Math.floor(weapon.damage * 4).toString(), '#00ffff');

                                    this.lightningBolts.push({
                                        x1: target.x,
                                        y1: target.y - 600, // Bolt from sky
                                        x2: target.x,
                                        y2: target.y,
                                        life: 15
                                    });
                                    this.spawnParticle(target.x, target.y, '#00ffff', 20);
                                    if (i === 0) audio.playHit();
                                }
                            }
                            weapon.cooldownTimer = weapon.cooldown;
                        } else if (weapon.type === WeaponType.ENEMY_SLOW_TRAP) {
                            for (let i = 0; i < weapon.count; i++) {
                                this.projectiles.push({
                                    id: 'slowtrap_' + Math.random().toString(),
                                    x: this.player.x,
                                    y: this.player.y,
                                    vx: 0,
                                    vy: 0,
                                    damage: weapon.damage / 10,
                                    duration: weapon.duration || 600,
                                    radius: 60 * weapon.area,
                                    color: 'rgba(0, 255, 255, 0.4)',
                                    pierce: 9999
                                });
                            }
                            weapon.cooldownTimer = weapon.cooldown;
                        } else if (weapon.type === WeaponType.DASH_SHOCKWAVE) {
                            // Check basic pseudo-movement via speed threshold (always spawn since no velocity tracking, acts as constant trail)
                            this.projectiles.push({
                                id: 'shockwave_' + Math.random().toString(),
                                x: this.player.x,
                                y: this.player.y,
                                vx: 0,
                                vy: 0,
                                damage: weapon.damage,
                                duration: 30, // Quickly expands and fades
                                radius: 20 * weapon.area,
                                color: 'rgba(255, 255, 255, 0.8)',
                                pierce: 9999
                            });
                            weapon.cooldownTimer = 20; // drops frequently
                        } else {
                            // CATCH ALL: If weapon logic isn't explicitly defined, shoot a generic bouncing/piercing projectile so it still functions!
                            let nearest = null;
                            let minDist = Infinity;
                            for (const e of this.enemies) {
                                const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
                                if (d < minDist) { minDist = d; nearest = e; }
                            }

                            if (nearest) {
                                for (let i = 0; i < weapon.count; i++) {
                                    const spread = weapon.count > 1 ? (Math.random() - 0.5) * 0.5 : 0;
                                    const angle = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x) + spread;
                                    this.projectiles.push({
                                        id: 'generic_' + Math.random().toString(),
                                        x: this.player.x,
                                        y: this.player.y,
                                        vx: Math.cos(angle) * (weapon.speed || 8),
                                        vy: Math.sin(angle) * (weapon.speed || 8),
                                        damage: weapon.damage,
                                        duration: 120, // 2 seconds
                                        radius: 6,
                                        color: '#ffffff',
                                        pierce: weapon.pierce || 1
                                    });
                                }
                                audio.playShoot();
                                weapon.cooldownTimer = weapon.cooldown;
                            }
                        }
                    }
                }
            } else {
                weapon.cooldownTimer--;
                if (weapon.cooldownTimer <= 0) {
                    weapon.isActive = true;
                    weapon.activeTimer = weapon.duration;
                    weapon.cooldownTimer = 0; // Ready to fire immediately
                }
            }
        });

        // --- Update Projectiles ---
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];

            if (p.id.startsWith('blackhole_')) {
                // Suck in enemies
                this.enemies.forEach(e => {
                    const dist = Math.hypot(e.x - p.x, e.y - p.y);
                    if (dist < p.radius * 3) {
                        const angle = Math.atan2(p.y - e.y, p.x - e.x);
                        e.x += Math.cos(angle) * 4;
                        e.y += Math.sin(angle) * 4;
                        // Center damage
                        if (dist < p.radius) {
                            e.hp -= p.damage / 20; // damage over time
                        }
                    }
                });

                // Spawn particles visually sucking in
                if (Math.random() < 0.2) {
                    this.particles.push({
                        id: 'bh_part_' + Math.random().toString(),
                        x: p.x + (Math.random() - 0.5) * p.radius * 2,
                        y: p.y + (Math.random() - 0.5) * p.radius * 2,
                        vx: 0, vy: 0,
                        life: 15, maxLife: 15,
                        color: '#aa00ff', size: 2
                    });
                }
                p.duration--;
            } else if (p.id.startsWith('orb_')) {
                const weaponId = p.id.split('_')[1];
                const weapon = this.weapons.find(w => w.id === weaponId);
                const count = weapon ? weapon.count : 2;
                const index = parseInt(p.id.split('_')[2]);

                let orbitRadius = 60;
                let rotateSpeed = 20; // Lower is faster

                if (weapon) {
                    if (weapon.type === WeaponType.SAW_BLADES) { orbitRadius = 100; rotateSpeed = 10; }
                    if (weapon.type === WeaponType.SPINNING_BLADES) { orbitRadius = 80; rotateSpeed = 15; }
                    if (weapon.type === WeaponType.FIRE_RING) { orbitRadius = 70; rotateSpeed = 8; }
                    if (weapon.type === WeaponType.HOLY_SHIELD) { orbitRadius = 90; rotateSpeed = 25; }
                    if (weapon.type === WeaponType.ICE_BARRIER) { orbitRadius = 110; rotateSpeed = 30; }
                    if (weapon.type === WeaponType.DARK_SOULS) { orbitRadius = 60 + Math.sin(this.gameTime / 10) * 20; rotateSpeed = 12; }
                    if (weapon.type === WeaponType.THUNDER_ORBIT) { orbitRadius = 120; rotateSpeed = 5; } // Super fast
                    if (weapon.type === WeaponType.FLOATING_SWORDS) { orbitRadius = 80 + Math.sin(this.gameTime / 15) * 30; rotateSpeed = 18; }

                    // Stat scaling
                    rotateSpeed = Math.max(2, rotateSpeed / (weapon.speed / 5));
                    if (weapon.type === WeaponType.SAW_BLADES) {
                        p.radius = 12 * weapon.area; // Increase blade size instead of orbit distance
                    } else if (weapon.type === WeaponType.FIRE_RING || weapon.type === WeaponType.ICE_BARRIER) {
                        p.radius = 15 * weapon.area;
                        orbitRadius *= weapon.area;
                    } else {
                        orbitRadius *= weapon.area;
                    }
                }

                const offset = (this.gameTime / rotateSpeed) + (index * (Math.PI * 2 / count));
                p.x = this.player.x + Math.cos(offset) * orbitRadius;
                p.y = this.player.y + Math.sin(offset) * orbitRadius;
                p.duration--;
            } else if (p.id.startsWith('homing_')) {
                // Homing logic
                let nearest = null;
                let minDist = Infinity;
                for (const e of this.enemies) {
                    const d = Math.hypot(e.x - p.x, e.y - p.y);
                    if (d < minDist) { minDist = d; nearest = e; }
                }
                if (nearest) {
                    const targetAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
                    const currentAngle = Math.atan2(p.vy, p.vx);
                    const newAngle = currentAngle + (targetAngle - currentAngle) * 0.1;
                    const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
                    p.vx = Math.cos(newAngle) * speed;
                    p.vy = Math.sin(newAngle) * speed;
                }
                p.x += p.vx;
                p.y += p.vy;
                p.duration--;
            } else if (p.id.startsWith('boomerang_')) {
                // Boomerang logic: return to player
                const angleToPlayer = Math.atan2(this.player.y - p.y, this.player.x - p.x);
                const currentAngle = Math.atan2(p.vy, p.vx);
                const newAngle = currentAngle + (angleToPlayer - currentAngle) * 0.05;
                const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
                p.vx = Math.cos(newAngle) * speed;
                p.vy = Math.sin(newAngle) * speed;
                p.y += p.vy;
                p.duration--;
            } else if (p.id.startsWith('mine_')) {
                // Check proximity
                let triggered = false;
                for (let j = 0; j < this.enemies.length; j++) {
                    const dist = Math.hypot(p.x - this.enemies[j].x, p.y - this.enemies[j].y);
                    if (dist < p.radius + 30) {
                        triggered = true;
                        break;
                    }
                }
                if (triggered) {
                    this.spawnParticle(p.x, p.y, '#ffaa00', 30);
                    this.spawnParticle(p.x, p.y, '#ff0000', 15);
                    const explosionRadius = 100 * (p.radius / 10);
                    this.enemies.forEach(e => {
                        if (Math.hypot(e.x - p.x, e.y - p.y) < explosionRadius) {
                            e.hp -= p.damage * 5; // massive burst
                            this.spawnText(e.x, e.y, Math.floor(p.damage * 5).toString(), '#ffaa00');
                        }
                    });
                    p.duration = 0; // Trigger destruction
                    audio.playShoot(); // explosion sound
                } else {
                    p.duration--;
                }
            } else if (p.id.startsWith('slowtrap_')) {
                // Apply trap slowing to nearby enemies
                this.enemies.forEach(e => {
                    if (Math.hypot(e.x - p.x, e.y - p.y) < p.radius) {
                        e.speed *= 0.5;
                        if (Math.random() < 0.05) this.spawnParticle(e.x, e.y, 'rgba(0, 255, 255, 0.5)', 1);
                    }
                });
                p.duration--;
            } else if (p.id.startsWith('shockwave_')) {
                // Pulse and knockback
                this.enemies.forEach(e => {
                    if (Math.hypot(e.x - p.x, e.y - p.y) < p.radius) {
                        e.hp -= p.damage / 30; // apply brief dot damage
                        e.freezeTimer = 10; // short stun
                    }
                });
                p.radius += 2; // Expand
                p.duration--;
            } else if (p.id.startsWith('bone_')) {
                // Bone logic: bounce off edges
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < 0 || p.x > this.canvas.width) p.vx *= -1;
                if (p.y < 0 || p.y > this.canvas.height) p.vy *= -1;
                p.duration--;
            } else if (p.id.startsWith('ricochet_')) {
                // Ricochet logic: handled in collision
                p.x += p.vx;
                p.y += p.vy;
                p.duration--;
            } else if (p.id.startsWith('arrow_')) {
                if (p.attachedEnemy) {
                    const target = this.enemies.find(en => en.id === p.attachedEnemy);
                    if (target) {
                        p.x = target.x;
                        p.y = target.y;
                    } else {
                        p.duration = 0; // Target died early, explode now
                    }
                } else {
                    p.x += p.vx;
                    p.y += p.vy;
                }
                p.duration--;
            } else {
                p.x += p.vx;
                p.y += p.vy;
                p.duration--;
            }

            if (p.duration <= 0) {
                // Handle explosions for rockets, fireballs, and arrows when they expire or hit their target
                if (p.id.startsWith('rocket_') || p.id.startsWith('fireball_') || p.id.startsWith('arrow_')) {
                    const explosionRadius = p.id.startsWith('rocket_') ? 100 : 60;
                    this.spawnParticle(p.x, p.y, '#ff4400', 10);

                    this.enemies.forEach(e => {
                        const dist = Math.hypot(e.x - p.x, e.y - p.y);
                        if (dist < explosionRadius) {
                            e.hp -= p.damage * 1.5; // Explosions do bonus damage
                            this.spawnText(e.x, e.y, Math.floor(p.damage * 1.5).toString(), '#ffaa00');
                        }
                    });
                }
                this.projectiles.splice(i, 1);
                continue;
            }

            // Projectile Collision
            for (const e of this.enemies) {
                const dist = Math.hypot(p.x - e.x, p.y - e.y);
                if (dist < p.radius + e.radius) {
                    e.hp -= p.damage;
                    if (Math.random() < 0.2) audio.playHit();
                    this.spawnText(e.x, e.y - 10, Math.floor(p.damage).toString(), '#ffff00');
                    this.spawnParticle(e.x, e.y, p.color, 3);

                    // Add knockback logic
                    if (p.knockback) {
                        const angle = Math.atan2(e.y - p.y, e.x - p.x);
                        e.x += Math.cos(angle) * p.knockback;
                        e.y += Math.sin(angle) * p.knockback;
                    }

                    // Ice Barrier apply Slow Debuff (simulation)
                    if (p.color === '#aaffff') {
                        e.speed *= 0.95;
                    }

                    // Dark Souls respawn
                    if (p.color === '#440022' && p.duration > 30) {
                        p.duration = 30; // Shrink its life so it pops out of existence quickly when hitting
                        p.pierce = 0; // Prevent hitting again
                    }

                    // Poison Darts
                    if (p.id.startsWith('poison_')) {
                        e.poisonTimer = 300; // 5 seconds of DoT
                        e.poisonDamage = p.damage / 60; // Spread damage over time
                    }

                    // Explosive Arrows stick
                    if (p.id.startsWith('arrow_') && !p.attachedEnemy) {
                        p.attachedEnemy = e.id;
                        p.pierce = 999; // Don't reduce pierce, wait for duration to end
                        continue; // Skip immediate damage
                    }

                    p.pierce--;

                    // Fireballs and Rockets explode on contact
                    if (p.id.startsWith('rocket_') || p.id.startsWith('fireball_')) {
                        p.duration = 0; // Force explosion via duration <= 0 block
                        continue;
                    }

                    if (p.id.startsWith('ricochet_') && p.pierce > 0) {
                        // Find next target
                        let nearest = null;
                        let minDist = Infinity;
                        for (const other of this.enemies) {
                            if (other.id === e.id) continue;
                            const d = Math.hypot(other.x - p.x, other.y - p.y);
                            if (d < minDist) { minDist = d; nearest = other; }
                        }
                        if (nearest) {
                            const angle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
                            const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
                            p.vx = Math.cos(angle) * speed;
                            p.vy = Math.sin(angle) * speed;
                        } else {
                            p.vx *= -1;
                            p.vy *= -1;
                        }
                    } else if (p.pierce <= 0) {
                        this.projectiles.splice(i, 1);
                        break;
                    }
                }
            }
        }

        // --- Update Summons ---
        for (let i = this.summons.length - 1; i >= 0; i--) {
            const s = this.summons[i];

            // Find target
            let nearest = null;
            let minDist = Infinity;
            for (const e of this.enemies) {
                const d = Math.hypot(e.x - s.x, e.y - s.y);
                if (d < minDist) { minDist = d; nearest = e; }
            }

            if (nearest) {
                const angle = Math.atan2(nearest.y - s.y, nearest.x - s.x);
                s.x += Math.cos(angle) * s.speed;
                s.y += Math.sin(angle) * s.speed;

                if (minDist < s.radius + nearest.radius) {
                    nearest.hp -= s.damage / 10;
                    if (Math.random() < 0.1) this.spawnParticle(nearest.x, nearest.y, '#ffffff', 1);
                }
            } else {
                // Follow player
                const angle = Math.atan2(this.player.y - s.y, this.player.x - s.x);
                const dist = Math.hypot(this.player.x - s.x, this.player.y - s.y);
                if (dist > 50) {
                    s.x += Math.cos(angle) * s.speed;
                    s.y += Math.sin(angle) * s.speed;
                }
            }

            // Visual flame trail for flame spirit
            if (s.type === WeaponType.FLAME_SPIRIT && Math.random() < 0.3) {
                this.particles.push({
                    id: 'flame_' + Math.random().toString(),
                    x: s.x + (Math.random() - 0.5) * s.radius,
                    y: s.y + (Math.random() - 0.5) * s.radius,
                    vx: 0,
                    vy: -1, // rise up
                    life: 20, maxLife: 20,
                    color: Math.random() < 0.5 ? '#ff4400' : '#ffaa00', // red/orange
                    size: 2 + Math.random() * 2
                });
            }
        }

        // --- Update Enemies ---
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];

            // Move towards player (Only if time is NOT frozen and enemy is NOT frozen)
            if (this.timeFreezeTimer <= 0 && (!e.freezeTimer || e.freezeTimer <= 0)) {
                const angle = Math.atan2(this.player.y - e.y, this.player.x - e.x);
                e.x += Math.cos(angle) * e.speed;
                e.y += Math.sin(angle) * e.speed;

                // Separation (Basic flocking)
                for (let j = 0; j < this.enemies.length; j++) {
                    if (i === j) continue;
                    const other = this.enemies[j];
                    const dist = Math.hypot(e.x - other.x, e.y - other.y);
                    if (dist < e.radius + other.radius) {
                        const pushAngle = Math.atan2(e.y - other.y, e.x - other.x);
                        e.x += Math.cos(pushAngle) * 0.5;
                        e.y += Math.sin(pushAngle) * 0.5;
                    }
                }
            }

            // Apply Poison DoT
            if (e.poisonTimer && e.poisonTimer > 0) {
                let dotDmg = e.poisonDamage || 0;
                if (e.corruptionMult && e.corruptionTimer && e.corruptionTimer > 0) dotDmg *= e.corruptionMult;
                e.hp -= dotDmg;

                e.poisonTimer--;
                if (this.gameTime % 30 === 0) {
                    this.spawnParticle(e.x, e.y, '#00ff00', 1);
                    this.spawnText(e.x, e.y - 5, Math.floor(dotDmg * 30).toString(), '#00ff00');
                }
            }

            // Decay corruption
            if (e.corruptionTimer && e.corruptionTimer > 0) {
                e.corruptionTimer--;
            }

            // Decay Freeze
            if (e.freezeTimer && e.freezeTimer > 0) e.freezeTimer--;

            // Apply Burn DoT
            if (e.burnTimer && e.burnTimer > 0) {
                let dotDmg = e.burnDamage || 0;
                if (e.corruptionMult && e.corruptionTimer && e.corruptionTimer > 0) dotDmg *= e.corruptionMult;
                e.hp -= dotDmg;
                e.burnTimer--;
                if (this.gameTime % 20 === 0) {
                    this.spawnParticle(e.x, e.y, '#ff4400', 1); // fire particle
                    this.spawnText(e.x, e.y - 15, Math.floor(dotDmg * 20).toString(), '#ff4400');
                }
            }

            // Decay Death Ray setup
            if (e.deathRayTimer && e.deathRayTimer > 0) {
                e.deathRayTimer--;
                if (e.deathRayTimer <= 0) {
                    e.deathRayStacks = 0; // reset stacks if beam disconnects
                }
            }

            // Check Death
            if (e.hp <= 0) {
                // XP scales with max health
                let xpValue = Math.max(1, Math.floor(e.maxHp / 10));
                if (e.type === 'KERNEL') xpValue *= 2; // Bonus XP for Kernel

                this.spawnXP(e.x, e.y, xpValue);

                // Random gold drop
                let goldChance = 0.2;
                if (e.type === 'KERNEL') goldChance = 1.0; // Guaranteed gold for Kernel

                if (Math.random() < goldChance) {
                    const goldVal = e.type === 'KERNEL' ? 100 : Math.floor(Math.random() * 10) + 5;
                    this.spawnGold(e.x, e.y, goldVal);
                }

                this.spawnParticle(e.x, e.y, e.color, 10);
                this.playerStats.killCount++;
                this.enemies.splice(i, 1);
                continue;
            }

            // Check Player Collision
            const distToPlayer = Math.hypot(e.x - this.player.x, e.y - this.player.y);
            if (distToPlayer < e.radius + 10) { // Player radius approx 10
                if (this.gameTime % 30 === 0) audio.playPlayerHit();
                this.playerStats.hp -= 0.5; // Damage per frame contact
                if (this.playerStats.hp <= 0) {
                    this.state = GameState.GAME_OVER;
                    this.onGameOver();
                }
            }
        }

        // --- Update XP Gems ---
        for (let i = this.xpGems.length - 1; i >= 0; i--) {
            const gem = this.xpGems[i];
            const dist = Math.hypot(gem.x - this.player.x, gem.y - this.player.y);

            if (dist < this.playerStats.pickupRange) {
                // Magnet effect
                gem.x += (this.player.x - gem.x) * 0.15;
                gem.y += (this.player.y - gem.y) * 0.15;

                if (dist < 15) {
                    this.playerStats.xp += gem.value;
                    audio.playXp();
                    this.xpGems.splice(i, 1);

                    // Level Up Check
                    if (this.playerStats.xp >= this.playerStats.nextLevelXp) {
                        this.playerStats.level++;
                        this.playerStats.xp -= this.playerStats.nextLevelXp;
                        this.playerStats.nextLevelXp = Math.floor(this.playerStats.nextLevelXp * 1.5);
                        this.playerStats.hp = Math.min(this.playerStats.hp + 20, this.playerStats.maxHp); // Heal on level up
                        this.pause();
                        this.onLevelUp(this.playerStats.level);
                    }
                }
            }
        }

        // --- Update Gold ---
        for (let i = this.goldItems.length - 1; i >= 0; i--) {
            const gold = this.goldItems[i];
            const dist = Math.hypot(gold.x - this.player.x, gold.y - this.player.y);

            if (dist < this.playerStats.pickupRange) {
                gold.x += (this.player.x - gold.x) * 0.15;
                gold.y += (this.player.y - gold.y) * 0.15;

                if (dist < 15) {
                    this.playerStats.gold += gold.value;
                    audio.playGold();
                    this.spawnText(gold.x, gold.y, `+${gold.value}G`, COLORS.gold);
                    this.goldItems.splice(i, 1);
                }
            }
        }

        // --- Update Particles ---
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life--;
            if (p.life <= 0) this.particles.splice(i, 1);
        }

        // --- Update Text ---
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const t = this.floatingTexts[i];
            t.y -= 0.5;
            t.life--;
            if (t.life <= 0) this.floatingTexts.splice(i, 1);
        }

        // --- Update Lightning Bolts ---
        for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
            this.lightningBolts[i].life--;
            if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
        }

        // --- Update Laser Beams ---
        for (let i = this.laserBeams.length - 1; i >= 0; i--) {
            this.laserBeams[i].life--;
            if (this.laserBeams[i].life <= 0) this.laserBeams.splice(i, 1);
        }

        // Spawn healing stations periodically
        if (this.gameTime % 2400 === 0) { // Every 40 seconds
            this.spawnHealingStation();
            if (this.healingStations.length > 10) this.healingStations.shift(); // Prevent too many
        }

        // --- Update Healing Stations ---
        for (let i = this.healingStations.length - 1; i >= 0; i--) {
            const station = this.healingStations[i];

            if (station.cooldownTimer > 0) {
                station.cooldownTimer--;
            }

            const dist = Math.hypot(station.x - this.player.x, station.y - this.player.y);
            if (dist < station.radius + 10 && station.cooldownTimer <= 0 && this.playerStats.hp < this.playerStats.maxHp) {
                this.playerStats.hp = Math.min(this.playerStats.maxHp, this.playerStats.hp + station.healAmount);
                station.cooldownTimer = station.maxCooldown;
                this.spawnText(station.x, station.y - 40, `+${station.healAmount} HP`, '#00ff00');
                this.spawnParticle(station.x, station.y, '#00ff00', 15);
                audio.playXp();
            }
        }

        this.spawnEnemy();
    }

    draw() {
        // Overlay a transparent blue if time is frozen
        if (this.timeFreezeTimer > 0) {
            this.ctx.fillStyle = 'rgba(0, 50, 50, 0.4)'; // Dark blue tint
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        } else {
            // Clear background
            this.ctx.fillStyle = COLORS.background;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // Camera transform (Center player)
        this.ctx.save();
        this.ctx.translate(this.canvas.width / 2 - this.player.x, this.canvas.height / 2 - this.player.y);

        // Draw Map Background
        if (this.mapPattern) {
            this.ctx.fillStyle = this.mapPattern;

            // The canvas context is already translated so that player is at the center of the screen
            // The visible area in world coordinates starts at (player.x - width/2, player.y - height/2)
            const startX = this.player.x - this.canvas.width / 2;
            const startY = this.player.y - this.canvas.height / 2;

            // We draw a rectangle covering the entire viewport in the world space
            this.ctx.fillRect(startX, startY, this.canvas.width, this.canvas.height);
        } else {
            // Fallback grid
            this.ctx.strokeStyle = COLORS.grid;
            this.ctx.lineWidth = 1;
            this.ctx.beginPath();
            const gridSize = 100;
            const startX = Math.floor((this.player.x - this.canvas.width / 2) / gridSize) * gridSize;
            const endX = startX + this.canvas.width + gridSize;
            const startY = Math.floor((this.player.y - this.canvas.height / 2) / gridSize) * gridSize;
            const endY = startY + this.canvas.height + gridSize;

            for (let x = startX; x <= endX; x += gridSize) {
                this.ctx.moveTo(x, startY);
                this.ctx.lineTo(x, endY);
            }
            for (let y = startY; y <= endY; y += gridSize) {
                this.ctx.moveTo(startX, y);
                this.ctx.lineTo(endX, y);
            }
            this.ctx.stroke();
        }

        // Draw XP
        this.xpGems.forEach(gem => {
            this.ctx.fillStyle = gem.color;
            this.ctx.beginPath();
            this.ctx.arc(gem.x, gem.y, gem.radius, 0, Math.PI * 2);
            this.ctx.fill();
        });

        // Draw Gold
        this.goldItems.forEach(gold => {
            this.ctx.fillStyle = gold.color;
            this.ctx.shadowBlur = 10;
            this.ctx.shadowColor = gold.color;
            this.ctx.beginPath();
            this.ctx.arc(gold.x, gold.y, gold.radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        });

        // Draw Enemies
        this.enemies.forEach(e => {
            // Frozen styling vs normal
            if (this.timeFreezeTimer > 0 || (e.freezeTimer && e.freezeTimer > 0)) {
                this.ctx.fillStyle = '#00ffff';
                this.ctx.shadowColor = '#00ffff';
            } else if (e.deathRayTimer && e.deathRayTimer > 0) {
                // Gets brighter/vibrates from death ray
                this.ctx.fillStyle = '#ff00ff';
                this.ctx.shadowColor = '#ffaa00';
                e.x += (Math.random() - 0.5) * 2; // subtle vibrate
                e.y += (Math.random() - 0.5) * 2;
            } else if (e.burnTimer && e.burnTimer > 0) {
                this.ctx.fillStyle = '#ff4400';
                this.ctx.shadowColor = '#ff0000';
            } else {
                this.ctx.fillStyle = e.color;
                this.ctx.shadowColor = e.color;
            }
            this.ctx.shadowBlur = 10;
            this.ctx.fillRect(e.x - e.radius, e.y - e.radius, e.radius * 2, e.radius * 2);
            this.ctx.shadowBlur = 0;

            // Health bar
            this.ctx.fillStyle = 'red';
            this.ctx.fillRect(e.x - e.radius, e.y - e.radius - 5, e.radius * 2, 3);
            this.ctx.fillStyle = 'green';
            this.ctx.fillRect(e.x - e.radius, e.y - e.radius - 5, (e.radius * 2) * (e.hp / e.maxHp), 3);
        });

        // Draw Projectiles
        this.projectiles.forEach(p => {
            this.ctx.fillStyle = p.color;
            this.ctx.shadowBlur = 5;
            this.ctx.shadowColor = p.color;

            if (p.id.startsWith('blackhole_')) {
                // Event horizon
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                this.ctx.fillStyle = '#000000';
                this.ctx.fill();
                this.ctx.lineWidth = 3;
                this.ctx.strokeStyle = '#aa00ff';
                this.ctx.stroke();

                // Accretion disk
                this.ctx.beginPath();
                this.ctx.ellipse(p.x, p.y, p.radius * 1.5, p.radius * 0.5, this.gameTime / 10, 0, Math.PI * 2);
                this.ctx.strokeStyle = 'rgba(170, 0, 255, 0.5)';
                this.ctx.stroke();
            } else if (p.id.startsWith('ice_')) {
                // Draw shard shape
                this.ctx.beginPath();
                this.ctx.moveTo(p.x, p.y - p.radius * 2);
                this.ctx.lineTo(p.x + p.radius, p.y);
                this.ctx.lineTo(p.x, p.y + p.radius * 2);
                this.ctx.lineTo(p.x - p.radius, p.y);
                this.ctx.closePath();
                this.ctx.fill();
            } else if (p.id.startsWith('homing_')) {
                // Draw diamond shape
                this.ctx.beginPath();
                this.ctx.moveTo(p.x, p.y - p.radius);
                this.ctx.lineTo(p.x + p.radius, p.y);
                this.ctx.lineTo(p.x, p.y + p.radius);
                this.ctx.lineTo(p.x - p.radius, p.y);
                this.ctx.closePath();
                this.ctx.fill();
            } else if (p.id.startsWith('mine_')) {
                this.ctx.fillStyle = '#444';
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.fillStyle = (this.gameTime % 30 < 15) ? '#f00' : '#444'; // blinking light
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius / 2, 0, Math.PI * 2);
                this.ctx.fill();
            } else if (p.id.startsWith('slowtrap_')) {
                this.ctx.fillStyle = p.color;
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.strokeStyle = '#0ff';
                this.ctx.lineWidth = 1;
                this.ctx.stroke();
            } else if (p.id.startsWith('shockwave_')) {
                this.ctx.strokeStyle = p.color;
                this.ctx.lineWidth = 3;
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                this.ctx.stroke();
            } else if (p.id.startsWith('knife_') || p.id.startsWith('shadow_')) {
                // Dagger shape
                const angle = Math.atan2(p.vy, p.vx);
                this.ctx.translate(p.x, p.y);
                this.ctx.rotate(angle);
                this.ctx.beginPath();
                this.ctx.moveTo(p.radius * 2, 0); // Tip
                this.ctx.lineTo(-p.radius, p.radius);
                this.ctx.lineTo(-p.radius, -p.radius);
                this.ctx.closePath();
                this.ctx.fill();
                this.ctx.rotate(-angle);
                this.ctx.translate(-p.x, -p.y);
            } else if (p.id.startsWith('boomerang_')) {
                // Spinning crescent
                this.ctx.translate(p.x, p.y);
                this.ctx.rotate(this.gameTime / 5);
                this.ctx.beginPath();
                this.ctx.arc(0, 0, p.radius, 0, Math.PI);
                this.ctx.arc(0, -2, p.radius - 2, Math.PI, 0, true);
                this.ctx.fill();
                this.ctx.rotate(-this.gameTime / 5);
                this.ctx.translate(-p.x, -p.y);
            } else if (p.id.startsWith('bone_')) {
                // Bone shape: tumbling rectangle with circles
                this.ctx.translate(p.x, p.y);
                this.ctx.rotate(this.gameTime / 10);
                this.ctx.fillRect(-p.radius, -2, p.radius * 2, 4);
                this.ctx.beginPath();
                this.ctx.arc(-p.radius, -2, 3, 0, Math.PI * 2);
                this.ctx.arc(-p.radius, 2, 3, 0, Math.PI * 2);
                this.ctx.arc(p.radius, -2, 3, 0, Math.PI * 2);
                this.ctx.arc(p.radius, 2, 3, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.rotate(-this.gameTime / 10);
                this.ctx.translate(-p.x, -p.y);
            } else if (p.id.startsWith('rocket_') || p.id.startsWith('arrow_')) {
                // Rocket/Arrow shape
                const angle = Math.atan2(p.vy, p.vx);
                this.ctx.translate(p.x, p.y);
                this.ctx.rotate(angle);
                this.ctx.fillRect(-p.radius, -p.radius / 2, p.radius * 2, p.radius);
                // Tip
                this.ctx.beginPath();
                this.ctx.moveTo(p.radius, -p.radius / 2);
                this.ctx.lineTo(p.radius + 4, 0);
                this.ctx.lineTo(p.radius, p.radius / 2);
                this.ctx.fill();
                // Tail fire for rocket
                if (p.id.startsWith('rocket_')) {
                    this.ctx.fillStyle = '#ff0000';
                    this.ctx.beginPath();
                    this.ctx.moveTo(-p.radius, -p.radius / 2 + 1);
                    this.ctx.lineTo(-p.radius - (Math.random() * 10), 0);
                    this.ctx.lineTo(-p.radius, p.radius / 2 - 1);
                    this.ctx.fill();
                }
                this.ctx.rotate(-angle);
                this.ctx.translate(-p.x, -p.y);
            } else if (p.id.startsWith('fireball_')) {
                // Pulsating fireball
                const pulse = Math.sin(this.gameTime / 3) * 2;
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius + pulse, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.fillStyle = '#ffff00';
                this.ctx.beginPath();
                this.ctx.arc(p.x, p.y, p.radius / 2, 0, Math.PI * 2);
                this.ctx.fill();
            } else {
                let isSaw = false;
                if (p.id.startsWith('orb_')) {
                    const wid = p.id.split('_')[1];
                    const w = this.weapons.find(wp => wp.id === wid);
                    if (w && w.type === 'SAW_BLADES') isSaw = true;
                }

                if (isSaw) {
                    this.ctx.translate(p.x, p.y);
                    this.ctx.rotate(this.gameTime / 2); // Fast spin
                    this.ctx.fillStyle = '#777777';
                    this.ctx.beginPath();
                    this.ctx.arc(0, 0, p.radius * 0.7, 0, Math.PI * 2);
                    this.ctx.fill();

                    this.ctx.fillStyle = '#aaaaaa';
                    // Draw teeth
                    const teeth = 8;
                    for (let i = 0; i < teeth; i++) {
                        this.ctx.rotate((Math.PI * 2) / teeth);
                        this.ctx.beginPath();
                        this.ctx.moveTo(p.radius * 0.6, -2);
                        this.ctx.lineTo(p.radius + 2, 0);
                        this.ctx.lineTo(p.radius * 0.6, 2);
                        this.ctx.fill();
                    }

                    // Center hole
                    this.ctx.fillStyle = '#222222';
                    this.ctx.beginPath();
                    this.ctx.arc(0, 0, p.radius * 0.3, 0, Math.PI * 2);
                    this.ctx.fill();

                    this.ctx.rotate(-(this.gameTime / 2));
                    this.ctx.translate(-p.x, -p.y);
                } else {
                    this.ctx.beginPath();
                    this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                    this.ctx.fill();
                }
            }
            this.ctx.shadowBlur = 0;
        });

        // Draw Particles
        this.particles.forEach(p => {
            this.ctx.globalAlpha = p.life / p.maxLife;
            this.ctx.fillStyle = p.color;
            this.ctx.fillRect(p.x, p.y, p.size, p.size);
            this.ctx.globalAlpha = 1;
        });

        // Draw Floating Text
        this.ctx.font = '12px Courier New';
        this.floatingTexts.forEach(t => {
            this.ctx.fillStyle = t.color;
            this.ctx.fillText(t.text, t.x, t.y);
        });

        // Draw Lightning Bolts
        this.ctx.strokeStyle = '#00ffff';
        this.ctx.lineWidth = 2;
        this.lightningBolts.forEach(bolt => {
            this.ctx.globalAlpha = bolt.life / 10;

            // Screen flash effect
            if (bolt.life === 10) {
                this.ctx.save();
                this.ctx.setTransform(1, 0, 0, 1, 0, 0);
                this.ctx.fillStyle = 'rgba(0, 255, 255, 0.05)';
                this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
                this.ctx.restore();
            }

            this.ctx.beginPath();
            this.ctx.moveTo(bolt.x1, bolt.y1);

            // Add some jaggedness
            const midX = (bolt.x1 + bolt.x2) / 2 + (Math.random() - 0.5) * 20;
            const midY = (bolt.y1 + bolt.y2) / 2 + (Math.random() - 0.5) * 20;
            this.ctx.lineTo(midX, midY);
            this.ctx.lineTo(bolt.x2, bolt.y2);
            this.ctx.stroke();
            this.ctx.globalAlpha = 1;
        });

        // Draw Laser Beams
        this.ctx.globalCompositeOperation = 'lighter';
        this.laserBeams.forEach(laser => {
            this.ctx.globalAlpha = laser.life / 10;
            this.ctx.strokeStyle = laser.color;
            this.ctx.lineWidth = laser.width;

            this.ctx.beginPath();
            this.ctx.moveTo(laser.x1, laser.y1);
            this.ctx.lineTo(laser.x2, laser.y2);
            this.ctx.stroke();

            // Core
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = laser.width / 2;
            this.ctx.stroke();
        });
        this.ctx.globalAlpha = 1;
        this.ctx.globalCompositeOperation = 'source-over';

        // Draw Auras
        this.weapons.forEach(w => {
            if (w.isActive && (w.type.startsWith('AURA_') || w.type.endsWith('_AURA') || w.type === WeaponType.RADIATION_ZONE || w.type === WeaponType.GRAVITY_FIELD || w.type === WeaponType.BLOOD_SIPHON || w.type === WeaponType.ELECTRIC_STORM)) {
                const radius = 120 * w.area;
                let color = 'rgba(0, 255, 255, 0.1)';
                let strokeColor = 'rgba(0, 255, 255, 0.3)';

                if (w.type === WeaponType.AURA_FIRE) {
                    color = 'rgba(255, 68, 0, 0.15)';
                    strokeColor = 'rgba(255, 68, 0, 0.4)';
                } else if (w.type === WeaponType.AURA_POISON) {
                    color = 'rgba(0, 255, 68, 0.15)';
                    strokeColor = 'rgba(0, 255, 68, 0.4)';
                } else if (w.type === WeaponType.RADIATION_ZONE) {
                    color = 'rgba(200, 255, 0, 0.15)';
                    strokeColor = 'rgba(200, 255, 0, 0.4)';
                } else if (w.type === WeaponType.GRAVITY_FIELD) {
                    color = 'rgba(100, 0, 255, 0.15)';
                    strokeColor = 'rgba(100, 0, 255, 0.4)';
                } else if (w.type === WeaponType.FROST_AURA) {
                    color = 'rgba(100, 200, 255, 0.15)';
                    strokeColor = 'rgba(100, 200, 255, 0.4)';
                } else if (w.type === WeaponType.BLOOD_SIPHON) {
                    color = 'rgba(200, 0, 0, 0.15)';
                    strokeColor = 'rgba(255, 0, 0, 0.4)';
                } else if (w.type === WeaponType.ELECTRIC_STORM) {
                    color = 'rgba(0, 255, 255, 0.1)';
                    strokeColor = 'rgba(255, 255, 0, 0.4)'; // Yellow outline, cyan inside
                } else if (w.type === WeaponType.CORRUPTION_AURA) {
                    color = 'rgba(50, 0, 50, 0.3)';
                    strokeColor = 'rgba(150, 0, 150, 0.6)';
                }

                this.ctx.fillStyle = color;
                this.ctx.strokeStyle = strokeColor;
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.arc(this.player.x, this.player.y, radius, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.stroke();

                const pulse = (Math.sin(this.gameTime / 10) + 1) * 5;
                this.ctx.beginPath();
                this.ctx.arc(this.player.x, this.player.y, radius + pulse, 0, Math.PI * 2);
                this.ctx.stroke();
            }
        });

        // Draw Summons
        this.summons.forEach(s => {
            if (s.type === WeaponType.FLAME_SPIRIT) {
                this.ctx.fillStyle = '#ff2200'; // fiery red
                this.ctx.shadowBlur = 15;
                this.ctx.shadowColor = '#ff5500';
            } else {
                this.ctx.fillStyle = '#ffffff';
                this.ctx.shadowBlur = 0;
            }

            this.ctx.beginPath();
            this.ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
            this.ctx.fill();

            if (s.type === WeaponType.FLAME_SPIRIT) {
                this.ctx.strokeStyle = '#ffff00'; // yellow core/outline
            } else {
                this.ctx.strokeStyle = '#00ffcc';
            }
            this.ctx.lineWidth = 1.5;
            this.ctx.stroke();
            this.ctx.shadowBlur = 0; // reset
        });

        // Draw Healing Stations
        this.healingStations.forEach(station => {
            this.ctx.fillStyle = '#111';
            this.ctx.beginPath();
            this.ctx.arc(station.x, station.y, station.radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.strokeStyle = '#00ff00';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();

            // Inner cross
            this.ctx.fillStyle = station.cooldownTimer <= 0 ? '#00ff00' : '#444';
            const crossSize = 10;
            this.ctx.fillRect(station.x - crossSize, station.y - 3, crossSize * 2, 6);
            this.ctx.fillRect(station.x - 3, station.y - crossSize, 6, crossSize * 2);

            if (station.cooldownTimer > 0) {
                // Cooldown ring
                const ratio = 1 - (station.cooldownTimer / station.maxCooldown);
                this.ctx.strokeStyle = '#00ff00';
                this.ctx.beginPath();
                this.ctx.arc(station.x, station.y, station.radius, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * ratio));
                this.ctx.stroke();
            }
        });

        // Draw Player
        if (this.playerImage.complete && this.playerImage.naturalWidth !== 0) {
            // Draw the PNG image
            const size = 32; // Render size of the character
            this.ctx.shadowBlur = 20;
            this.ctx.shadowColor = COLORS.player;
            this.ctx.drawImage(this.playerImage, this.player.x - size / 2, this.player.y - size / 2, size, size);
            this.ctx.shadowBlur = 0;
        } else {
            // Fallback if image not found or not loaded
            this.ctx.fillStyle = COLORS.player;
            this.ctx.shadowBlur = 20;
            this.ctx.shadowColor = COLORS.player;
            this.ctx.beginPath();
            this.ctx.arc(this.player.x, this.player.y, 10, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        }

        this.ctx.restore();

        // --- Draw Minimap ---
        this.drawMinimap();
    }

    drawMinimap() {
        const size = 150;
        const margin = 20;
        const x = this.canvas.width - size - margin;
        const y = margin;
        const scale = 0.05; // 1 pixel in minimap = 20 pixels in game

        // Background
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = 2;
        this.ctx.fillRect(x, y, size, size);
        this.ctx.strokeRect(x, y, size, size);

        this.ctx.save();
        this.ctx.beginPath();
        this.ctx.rect(x, y, size, size);
        this.ctx.clip();

        const centerX = x + size / 2;
        const centerY = y + size / 2;

        // Draw Gold on Minimap
        this.goldItems.forEach(gold => {
            const relX = (gold.x - this.player.x) * scale;
            const relY = (gold.y - this.player.y) * scale;
            if (Math.abs(relX) < size / 2 && Math.abs(relY) < size / 2) {
                this.ctx.fillStyle = COLORS.gold;
                this.ctx.fillRect(centerX + relX - 1, centerY + relY - 1, 2, 2);
            }
        });

        // Draw Enemies on Minimap
        this.enemies.forEach(e => {
            const relX = (e.x - this.player.x) * scale;
            const relY = (e.y - this.player.y) * scale;
            if (Math.abs(relX) < size / 2 && Math.abs(relY) < size / 2) {
                this.ctx.fillStyle = e.color;
                this.ctx.fillRect(centerX + relX - 1, centerY + relY - 1, 2, 2);
            }
        });

        // Draw Healing Stations on Minimap
        this.healingStations.forEach(station => {
            const relX = (station.x - this.player.x) * scale;
            const relY = (station.y - this.player.y) * scale;
            if (Math.abs(relX) < size / 2 && Math.abs(relY) < size / 2) {
                this.ctx.fillStyle = station.cooldownTimer <= 0 ? '#00ff00' : '#444';
                this.ctx.beginPath();
                this.ctx.arc(centerX + relX, centerY + relY, 2, 0, Math.PI * 2);
                this.ctx.fill();
            }
        });

        // Draw Player (Center)
        this.ctx.fillStyle = COLORS.player;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, 3, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();

        // Label
        this.ctx.fillStyle = '#666';
        this.ctx.font = '10px Courier New';
        this.ctx.fillText('RADAR_LINK', x, y + size + 12);
    }

    loop(timestamp: number) {
        if (this.state === GameState.PAUSED_UPGRADE || this.state === GameState.PAUSED_STORE || this.state === GameState.GAME_OVER) return;

        const dt = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.update(dt);
        this.draw();

        requestAnimationFrame((t) => this.loop(t));
    }
}
