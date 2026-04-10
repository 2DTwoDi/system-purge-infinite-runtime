export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  PAUSED_UPGRADE = 'PAUSED_UPGRADE',
  PAUSED_STORE = 'PAUSED_STORE',
  GAME_OVER = 'GAME_OVER',
}

export enum WeaponType {
  BLASTER = 'BLASTER',
  ORBITAL = 'ORBITAL',
  NOVA = 'NOVA',
  LASER = 'LASER',
  KNIVES = 'KNIVES',
  MAGIC_MISSILE = 'MAGIC_MISSILE',
  FIREBALL = 'FIREBALL',
  ICE_SHARDS = 'ICE_SHARDS',
  LIGHTNING = 'LIGHTNING',
  POISON_DART = 'POISON_DART',
  BOOMERANG = 'BOOMERANG',
  ROCKET = 'ROCKET',
  SAW_BLADES = 'SAW_BLADES',
  SPINNING_BLADES = 'SPINNING_BLADES',
  FLOATING_SWORDS = 'FLOATING_SWORDS',
  HOLY_SHIELD = 'HOLY_SHIELD',
  FIRE_RING = 'FIRE_RING',
  ICE_BARRIER = 'ICE_BARRIER',
  THUNDER_ORBIT = 'THUNDER_ORBIT',
  DARK_SOULS = 'DARK_SOULS',
  AURA_FIRE = 'AURA_FIRE',
  AURA_POISON = 'AURA_POISON',
  MINE = 'MINE',
  METEOR = 'METEOR',
  SHADOW_DAGGER = 'SHADOW_DAGGER',
  BONE_THROW = 'BONE_THROW',
  EXPLOSIVE_ARROW = 'EXPLOSIVE_ARROW',
  RICOCHET_BULLET = 'RICOCHET_BULLET',
  FROST_AURA = 'FROST_AURA',
  ELECTRIC_STORM = 'ELECTRIC_STORM',
  CORRUPTION_AURA = 'CORRUPTION_AURA',
  GRAVITY_FIELD = 'GRAVITY_FIELD',
  RADIATION_ZONE = 'RADIATION_ZONE',
  BLOOD_SIPHON = 'BLOOD_SIPHON',
  FROST_BEAM = 'FROST_BEAM',
  FLAME_THROWER = 'FLAME_THROWER',
  CHAIN_LIGHTNING_BEAM = 'CHAIN_LIGHTNING_BEAM',
  DEATH_RAY = 'DEATH_RAY',
  SONIC_WAVE = 'SONIC_WAVE',
  WOLF_PET = 'WOLF_PET',
  SKELETON_ARMY = 'SKELETON_ARMY',
  TURRET_DRONE = 'TURRET_DRONE',
  FLAME_SPIRIT = 'FLAME_SPIRIT',
  ICE_GOLEM = 'ICE_GOLEM',
  GHOST_COMPANION = 'GHOST_COMPANION',
  MINI_MAGE = 'MINI_MAGE',
  SNIPER_DRONE = 'SNIPER_DRONE',
  GRENADE = 'GRENADE',
  ORBITAL_STRIKE = 'ORBITAL_STRIKE',
  NUCLEAR_PULSE = 'NUCLEAR_PULSE',
  BLACK_HOLE = 'BLACK_HOLE',
  TIME_FREEZE = 'TIME_FREEZE',
  KNOCKBACK_WAVE = 'KNOCKBACK_WAVE',
  TELEPORT_SLASH = 'TELEPORT_SLASH',
  THUNDER_STRIKE = 'THUNDER_STRIKE',
  ENEMY_SLOW_TRAP = 'ENEMY_SLOW_TRAP',
  DASH_SHOCKWAVE = 'DASH_SHOCKWAVE',
}

export interface PlayerStats {
  hp: number;
  maxHp: number;
  speed: number;
  pickupRange: number;
  xp: number;
  level: number;
  nextLevelXp: number;
  killCount: number;
  gold: number;
}

export interface Weapon {
  id: string;
  type: WeaponType;
  level: number;
  damage: number;
  cooldown: number; // Cooldown duration in frames
  cooldownTimer: number; // Current cooldown timer
  duration: number; // Active duration in frames
  activeTimer: number; // Current active timer
  isActive: boolean; // Whether the weapon is currently active
  area: number; // Size or range
  speed: number; // Projectile speed
  count: number; // Number of projectiles
  pierce: number;
  critChance: number;
  critMultiplier: number;
  knockback: number;
  dotMult?: number;
  debuffMult?: number;
  pullForce?: number;
  beamWidth?: number;
  chainCount?: number;
}

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  type: 'WEAPON' | 'STAT' | 'GLITCH' | 'WEAPON_DAMAGE';
  rarity: 'COMMON' | 'RARE' | 'CORRUPTED';
  weaponType?: WeaponType;
  statKey?: keyof PlayerStats;
  value?: number;
  flavorText?: string;
}

export interface Enemy {
  id: string;
  x: number;
  y: number;
  type: 'BUG' | 'LEAK' | 'BLOAT' | 'KERNEL';
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  color: string;
  poisonTimer?: number;
  poisonDamage?: number;
  corruptionTimer?: number;
  corruptionMult?: number;
  freezeTimer?: number;
  burnTimer?: number;
  burnDamage?: number;
  deathRayStacks?: number;
  deathRayTimer?: number;
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  duration: number;
  radius: number;
  color: string;
  pierce: number;
  knockback?: number;
  attachedEnemy?: string;
}

export interface Summon {
  id: string;
  x: number;
  y: number;
  type: WeaponType;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  radius: number;
  targetId?: string;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface XPGem {
  id: string;
  x: number;
  y: number;
  value: number;
  radius: number;
  color: string;
}

export interface Gold {
  id: string;
  x: number;
  y: number;
  value: number;
  radius: number;
  color: string;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

export interface HealingStation {
  id: string;
  x: number;
  y: number;
  radius: number;
  healAmount: number;
  cooldownTimer: number;
  maxCooldown: number;
}

