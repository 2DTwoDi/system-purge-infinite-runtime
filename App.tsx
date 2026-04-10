import React, { useState, useEffect, useRef } from 'react';
import GameCanvas from './components/GameCanvas';
import UIOverlay from './components/UIOverlay';
import UpgradeModal from './components/UpgradeModal';
import StoreModal from './components/StoreModal';
import MainMenu from './components/MainMenu';
import { audio } from './services/audioEngine';
import { GameEngine } from './services/gameEngine';
import { GameState, PlayerStats, Upgrade, WeaponType, Weapon } from './types';
import { PLAYER_BASE_STATS, STORE_ITEMS } from './constants';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [stats, setStats] = useState<PlayerStats>({ ...PLAYER_BASE_STATS });
  const [weapons, setWeapons] = useState<Weapon[]>([]);
  const [selectedUpgrades, setSelectedUpgrades] = useState<Upgrade[]>([]);
  const [gameTime, setGameTime] = useState(0);
  const [levelUpLevel, setLevelUpLevel] = useState(1);
  const [lastKills, setLastKills] = useState(0);

  // Load persistent gold
  useEffect(() => {
    const savedGold = localStorage.getItem('system_purge_gold');
    if (savedGold && engine) {
      engine.playerStats.gold = parseInt(savedGold);
      setStats(prev => ({ ...prev, gold: parseInt(savedGold) }));
    }
  }, [engine]);

  // Save gold periodically and on game over
  useEffect(() => {
    if (stats.gold !== undefined) {
      localStorage.setItem('system_purge_gold', stats.gold.toString());
    }
  }, [stats.gold]);

  // Poll engine for stats update for UI (15fps is enough for UI)
  useEffect(() => {
    if (!engine) return;

    const interval = setInterval(() => {
        setStats({ ...engine.playerStats });
        setWeapons([...engine.weapons]);
        setGameTime(engine.gameTime);
    }, 100);

    return () => clearInterval(interval);
  }, [engine]);

  const handleStart = () => {
      audio.init();
      audio.playClick();
      if (engine) {
          engine.reset();
      }
      setGameState(GameState.PLAYING);
      audio.startBGM();
  };

  const handleLevelUp = (level: number) => {
      setLevelUpLevel(level);
      setGameState(GameState.PAUSED_UPGRADE);
      audio.playLevelUp();
  };

  const handleOpenStore = () => {
      audio.playClick();
      setGameState(GameState.PAUSED_STORE);
  };

  const handleGameOver = () => {
      setLastKills(engine?.playerStats.killCount || 0);
      setGameState(GameState.GAME_OVER);
      audio.playGameOver();
  };

  const handlePurchase = (item: typeof STORE_ITEMS[number]) => {
      if (!engine) return;
      
      if (engine.playerStats.gold >= item.cost) {
          audio.playPurchase();
          engine.playerStats.gold -= item.cost;
          
          if (item.type === 'HEAL') {
              engine.playerStats.hp = Math.min(engine.playerStats.hp + item.value, engine.playerStats.maxHp);
          } else if (item.type === 'STAT' && item.statKey) {
              engine.playerStats[item.statKey] += item.value;
          } else if (item.type === 'GLOBAL_DAMAGE') {
              engine.weapons.forEach(w => w.damage *= item.value);
          } else if ((item as any).type === 'UNLOCK_WEAPON' && (item as any).weaponType) {
              const existing = engine.weapons.find(w => w.type === (item as any).weaponType);
              if (!existing) {
                  engine.weapons.push({
                      id: Math.random().toString(),
                      type: (item as any).weaponType,
                      level: 1,
                      damage: 15,
                      cooldown: 300, // 5 seconds
                      cooldownTimer: 0,
                      duration: 120, // 2 seconds
                      activeTimer: 120,
                      isActive: true,
                      area: 1,
                      speed: 10,
                      count: 1,
                      pierce: 2,
                      critChance: 0.1,
                      critMultiplier: 2,
                      knockback: 0,
                      dotMult: 1,
                      debuffMult: 1,
                      pullForce: 1,
                      beamWidth: 1,
                      chainCount: 3,
                      baseDuration: 180
                  });
              }
          }
          
          setStats({ ...engine.playerStats });
          setWeapons([...engine.weapons]);
          setSelectedUpgrades(prev => [...prev, {
              id: `store_${item.id}_${Date.now()}`,
              name: item.name,
              description: item.description,
              type: 'STAT',
              rarity: 'COMMON'
          } as Upgrade]);
      }
  };

  const handleUpgradeSelect = (upgrade: Upgrade) => {
      if (!engine) return;

      if (upgrade.type === 'STAT' && upgrade.value) {
          if (upgrade.id === 'stat_proj_dup') {
              engine.weapons.forEach(w => w.count += upgrade.value!);
          } else if (upgrade.id === 'stat_atk_speed' || upgrade.id === 'stat_cooldown') {
              engine.weapons.forEach(w => w.cooldown *= (1 - upgrade.value!));
          } else if (upgrade.id === 'stat_area_amp') {
              engine.weapons.forEach(w => w.area *= (1 + upgrade.value! / 100)); // converting 40 to 1.4 multiplier
          } else if (upgrade.id === 'stat_dmg_amp') {
              engine.weapons.forEach(w => w.damage *= (1 + upgrade.value!));
          } else if (upgrade.id === 'stat_dmg_flat_1') {
              engine.weapons.forEach(w => w.damage += upgrade.value!);
          } else if (upgrade.id === 'stat_pierce') {
              engine.weapons.forEach(w => w.pierce += upgrade.value!);
          } else if (upgrade.id === 'stat_proj_speed' || upgrade.id === 'stat_orbit_speed') {
              engine.weapons.forEach(w => w.speed *= (1 + upgrade.value!));
          } else if (upgrade.id === 'stat_knockback') {
              engine.weapons.forEach(w => w.knockback += upgrade.value!);
          } else if (upgrade.id === 'stat_dot_amp') {
              engine.weapons.forEach(w => w.dotMult = (w.dotMult || 1) * (1 + upgrade.value!));
          } else if (upgrade.id === 'stat_debuff_amp') {
              engine.weapons.forEach(w => w.debuffMult = (w.debuffMult || 1) * (1 + upgrade.value!));
          } else if (upgrade.id === 'stat_pull_force') {
              engine.weapons.forEach(w => w.pullForce = (w.pullForce || 1) * (1 + upgrade.value!));
          } else if (upgrade.id === 'stat_beam_width') {
              engine.weapons.forEach(w => w.beamWidth = (w.beamWidth || 1) * (1 + upgrade.value!));
          } else if (upgrade.id === 'stat_duration') {
              engine.weapons.forEach(w => w.duration *= (1 + upgrade.value!));
          } else if (upgrade.id === 'stat_chain_targets') {
              engine.weapons.forEach(w => w.chainCount = (w.chainCount || 1) + upgrade.value!);
          } else if (upgrade.statKey) {
              engine.playerStats[upgrade.statKey] += upgrade.value;
          }
      } else if (upgrade.type === 'WEAPON_DAMAGE' && upgrade.weaponType && upgrade.value) {
          const weapon = engine.weapons.find(w => w.type === upgrade.weaponType);
          if (weapon) {
              weapon.damage += upgrade.value;
              weapon.critChance += 0.02; 
          }
      } else if (upgrade.type === 'WEAPON') {
          const existing = engine.weapons.find(w => w.type === upgrade.weaponType);
          if (existing) {
              existing.level++;
              existing.damage *= 1.25;
              existing.duration += 30;
              existing.cooldown *= 0.92;
              
              // Category specific scaling
              const addCountTypes = [WeaponType.ORBITAL, WeaponType.SAW_BLADES, WeaponType.KNIVES, WeaponType.MAGIC_MISSILE, WeaponType.ICE_SHARDS, WeaponType.WOLF_PET, WeaponType.SPINNING_BLADES, WeaponType.FLOATING_SWORDS, WeaponType.HOLY_SHIELD, WeaponType.DARK_SOULS, WeaponType.FIRE_RING, WeaponType.ICE_BARRIER, WeaponType.THUNDER_ORBIT];
              if (addCountTypes.includes(existing.type)) {
                  existing.count++;
              }
              if (existing.type === WeaponType.LASER || existing.type === WeaponType.FIREBALL || existing.type === WeaponType.ROCKET) {
                  existing.area *= 1.2;
              }
              if (existing.type === WeaponType.ICE_SHARDS || existing.type === WeaponType.KNIVES || existing.type === WeaponType.BONE_THROW || existing.type === WeaponType.BOOMERANG) {
                  existing.pierce++;
              }
          } else {
              engine.weapons.push({
                  id: Math.random().toString(),
                  type: upgrade.weaponType!,
                  level: 1,
                  damage: 12,
                  cooldown: 300,
                  cooldownTimer: 0,
                  duration: 180,
                  activeTimer: 180,
                  isActive: true,
                  area: 1,
                  speed: 6,
                  count: 1,
                  pierce: 1,
                  critChance: 0.05,
                  critMultiplier: 2,
                  knockback: 0,
                  dotMult: 1,
                  debuffMult: 1,
                  pullForce: 1,
                  beamWidth: 1,
                  chainCount: 3,
                  baseDuration: 180
              });
          }
      }

      setGameState(GameState.PLAYING);
      audio.playClick();
      audio.startBGM();
      setSelectedUpgrades(prev => [...prev, upgrade]);
      if (engine) setWeapons([...engine.weapons]);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black text-white">
      {gameState === GameState.MENU && (
          <MainMenu onStart={handleStart} lastRunKills={lastKills} />
      )}

      {/* The Game Canvas exists in background but is active logic */}
      <GameCanvas 
        onEngineInit={setEngine} 
        onLevelUp={handleLevelUp}
        onOpenStore={handleOpenStore}
        onGameOver={handleGameOver}
        gameState={gameState}
      />

      {(gameState === GameState.PLAYING || gameState === GameState.PAUSED_STORE || gameState === GameState.PAUSED_UPGRADE) && (
          <UIOverlay stats={stats} weapons={weapons} upgrades={selectedUpgrades} time={gameTime} />
      )}

      {gameState === GameState.PAUSED_UPGRADE && (
          <UpgradeModal 
             level={levelUpLevel} 
             onSelect={handleUpgradeSelect} 
             killCount={stats.killCount}
          />
      )}

      {gameState === GameState.PAUSED_STORE && (
          <StoreModal 
             gold={stats.gold}
             onPurchase={handlePurchase}
             onClose={() => setGameState(GameState.PLAYING)}
          />
      )}

      {gameState === GameState.GAME_OVER && (
          <div className="absolute inset-0 bg-red-900/40 backdrop-blur-sm flex items-center justify-center z-[100] animate-shake">
              <div className="bg-black border-4 border-red-600 p-12 text-center shadow-[0_0_100px_rgba(220,38,38,0.5)]">
                  <h1 className="text-6xl font-black text-red-600 font-mono mb-4 glitch-text tracking-tighter">
                      YOU HAVE BEEN DELETED
                  </h1>
                  <p className="text-red-400 font-mono text-xl mb-8 italic">
                      FATAL_ERROR: YOUR_PROCESS_HAS_BEEN_TERMINATED_BY_THE_KERNEL
                  </p>
                  <div className="space-y-4">
                      <div className="text-red-700 font-mono text-sm">
                          PURGED_FILES: {stats.killCount} | RUNTIME: {Math.floor(gameTime/60)}s
                      </div>
                      <button 
                          onClick={() => { audio.playClick(); setGameState(GameState.MENU); }}
                          className="px-12 py-4 bg-red-600 text-black font-bold font-mono text-2xl hover:bg-white transition-colors cursor-pointer"
                      >
                          REBOOT_SYSTEM
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default App;
