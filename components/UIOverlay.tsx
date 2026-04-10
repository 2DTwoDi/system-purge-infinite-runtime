import React from 'react';
import { PlayerStats, Weapon, WeaponType, Upgrade } from '../types';

interface UIOverlayProps {
  stats: PlayerStats;
  weapons: Weapon[];
  upgrades: Upgrade[];
  time: number;
}

const UIOverlay: React.FC<UIOverlayProps> = ({ stats, weapons, upgrades, time }) => {
  const formatTime = (frames: number) => {
      const seconds = Math.floor(frames / 60);
      const m = Math.floor(seconds / 60);
      const s = seconds % 60;
      return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const hpPercent = (stats.hp / stats.maxHp) * 100;
  const xpPercent = (stats.xp / stats.nextLevelXp) * 100;

  const getWeaponIcon = (type: WeaponType) => {
    switch (type) {
      case WeaponType.BLASTER: return '⚡';
      case WeaponType.ORBITAL: return '🛡️';
      case WeaponType.NOVA: return '💥';
      case WeaponType.LASER: return '🔦';
      case WeaponType.KNIVES: return '🗡️';
      case WeaponType.MAGIC_MISSILE: return '🔮';
      case WeaponType.FIREBALL: return '🔥';
      case WeaponType.ICE_SHARDS: return '❄️';
      case WeaponType.LIGHTNING: return '🌩️';
      case WeaponType.POISON_DART: return '🧪';
      case WeaponType.BOOMERANG: return '🪃';
      case WeaponType.ROCKET: return '🚀';
      case WeaponType.SAW_BLADES: return '⚙️';
      case WeaponType.AURA_FIRE: return '♨️';
      case WeaponType.AURA_POISON: return '☣️';
      case WeaponType.MINE: return '💣';
      case WeaponType.METEOR: return '☄️';
      case WeaponType.SHADOW_DAGGER: return '🌑';
      case WeaponType.BONE_THROW: return '🦴';
      case WeaponType.EXPLOSIVE_ARROW: return '🏹';
      case WeaponType.RICOCHET_BULLET: return '🎯';
      case WeaponType.HOLY_SHIELD: return '✨';
      case WeaponType.FIRE_RING: return '⭕';
      case WeaponType.ICE_BARRIER: return '🧊';
      case WeaponType.THUNDER_ORBIT: return '🛸';
      case WeaponType.DARK_SOULS: return '👻';
      case WeaponType.FLOATING_SWORDS: return '⚔️';
      case WeaponType.FROST_AURA: return '🌨️';
      case WeaponType.ELECTRIC_STORM: return '⛈️';
      case WeaponType.CORRUPTION_AURA: return '💀';
      case WeaponType.GRAVITY_FIELD: return '🕳️';
      case WeaponType.RADIATION_ZONE: return '☢️';
      case WeaponType.BLOOD_SIPHON: return '🧛';
      case WeaponType.WOLF_PET: return '🐺';
      case WeaponType.SKELETON_ARMY: return '🧟';
      case WeaponType.TURRET_DRONE: return '🔫';
      case WeaponType.FLAME_SPIRIT: return '🧚';
      case WeaponType.ICE_GOLEM: return '🗿';
      case WeaponType.GHOST_COMPANION: return '👻';
      case WeaponType.MINI_MAGE: return '🧙';
      case WeaponType.SNIPER_DRONE: return '🔭';
      case WeaponType.GRENADE: return '🧨';
      case WeaponType.ORBITAL_STRIKE: return '🛰️';
      case WeaponType.NUCLEAR_PULSE: return '☢️';
      case WeaponType.BLACK_HOLE: return '🌀';
      case WeaponType.TIME_FREEZE: return '⏳';
      case WeaponType.KNOCKBACK_WAVE: return '🌊';
      case WeaponType.TELEPORT_SLASH: return '💨';
      case WeaponType.FROST_BEAM: return '🥶';
      case WeaponType.FLAME_THROWER: return '🔥';
      case WeaponType.DEATH_RAY: return '👁️';
      case WeaponType.CHAIN_LIGHTNING_BEAM: return '🌩️';
      case WeaponType.SONIC_WAVE: return '🔊';
      default: return '👾';
    }
  };

  return (
    <div className="absolute top-0 left-0 w-full h-full pointer-events-none p-5 flex flex-col justify-between">
      {/* Top Bar */}
      <div className="flex justify-between items-start">
          <div className="flex gap-4">
            <div className="bg-black/80 border border-green-500 p-2 rounded text-green-400 font-mono">
                <div className="text-xl font-bold">{formatTime(time)}</div>
                <div className="text-xs text-green-700">RUNTIME_CLOCK</div>
            </div>
            
            <div className="bg-black/80 border border-yellow-500 p-2 rounded text-yellow-400 font-mono">
                <div className="text-xl font-bold">{stats.gold}G</div>
                <div className="text-xs text-yellow-700">CREDITS</div>
            </div>

            <div className="bg-black/80 border border-yellow-500/30 p-2 rounded text-yellow-500/70 font-mono animate-pulse">
                <div className="text-sm font-bold">PRESS [B]</div>
                <div className="text-[10px]">KERNEL_STORE</div>
            </div>
          </div>
          
          {/* Shifted left to avoid minimap overlap (minimap is ~170px wide from right) */}
          <div className="mr-[170px] bg-black/80 border border-red-500 p-2 rounded text-red-400 font-mono text-right min-w-[120px]">
              <div className="text-xl font-bold">{stats.killCount}</div>
              <div className="text-xs text-red-700">FILES_PURGED</div>
          </div>
      </div>

      {/* Left Side: Abilities */}
      <div className="absolute top-24 left-4 flex flex-col gap-2">
        <div className="text-[10px] text-gray-500 font-mono mb-1 bg-black/40 px-1 w-fit">ACTIVE_PROCESSES</div>
        <div className="flex flex-col gap-2">
          {weapons.map((w) => {
            const progress = w.isActive 
              ? (w.activeTimer / w.duration) * 100 
              : (1 - w.cooldownTimer / w.cooldown) * 100;
            
            const isAlwaysActive = w.type === WeaponType.BLASTER;
            
            return (
              <div key={w.id} className="flex flex-col bg-black/80 border border-white/20 rounded-lg backdrop-blur-md shadow-lg w-40 overflow-hidden">
                <div className="flex items-center gap-3 p-2">
                  <div className={`w-10 h-10 flex items-center justify-center rounded-lg text-xl transition-colors leading-none ${w.isActive ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/10 text-gray-500'}`}>
                    <span>{getWeaponIcon(w.type)}</span>
                  </div>
                  <div className="font-mono overflow-hidden">
                    <div className="text-[10px] text-gray-400 leading-none truncate">{w.type}</div>
                    <div className="text-sm font-bold text-white">LEVEL {w.level}</div>
                  </div>
                </div>
                {/* Status Bar */}
                {!isAlwaysActive && (
                  <>
                    <div className="h-1 bg-gray-800 w-full">
                      <div 
                        className={`h-full transition-all duration-100 ${w.isActive ? 'bg-green-500' : 'bg-blue-500'}`}
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                    <div className="px-2 py-0.5 text-[8px] font-mono text-right text-gray-500">
                      {w.isActive ? 'ACTIVE' : 'REBOOTING...'}
                    </div>
                  </>
                )}
                {isAlwaysActive && (
                   <div className="px-2 py-0.5 text-[8px] font-mono text-right text-green-500/50">
                     CONTINUOUS_EXECUTION
                   </div>
                )}
              </div>
            );
          })}
          {weapons.length === 0 && upgrades.length === 0 && (
            <div className="text-xs text-gray-600 font-mono italic">NO_PROCESSES_ACTIVE</div>
          )}
          
          {/* Upgrade History / Passive Processes */}
          {upgrades.filter(u => u.type !== 'WEAPON').map((u, i) => (
            <div key={`${u.id}_${i}`} className="flex items-center gap-2 bg-black/40 border border-white/5 p-1.5 rounded text-[10px] font-mono w-40">
              <span className="text-blue-400">»</span>
              <span className="text-gray-300 truncate">{u.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Bars */}
      <div className="w-full max-w-2xl mx-auto space-y-2">
          {/* XP Bar */}
          <div className="relative h-4 bg-gray-900 border border-blue-900 rounded overflow-hidden">
              <div 
                  className="absolute top-0 left-0 h-full bg-blue-500 transition-all duration-200"
                  style={{ width: `${xpPercent}%` }}
              ></div>
              <div className="absolute top-0 w-full text-center text-xs text-white font-mono leading-4 drop-shadow-md">
                  LEVEL {stats.level}
              </div>
          </div>

          {/* HP Bar */}
          <div className="relative h-6 bg-gray-900 border border-red-900 rounded overflow-hidden">
             <div 
                  className="absolute top-0 left-0 h-full bg-red-600 transition-all duration-200"
                  style={{ width: `${hpPercent}%` }}
              ></div>
               <div className="absolute top-0 w-full text-center text-sm text-white font-mono leading-6 drop-shadow-md">
                  INTEGRITY: {Math.floor(stats.hp)} / {stats.maxHp}
              </div>
          </div>
      </div>
    </div>
  );
};

export default UIOverlay;
