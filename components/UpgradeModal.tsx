import React, { useEffect, useState } from 'react';
import { Upgrade, WeaponType } from '../types';
import { UPGRADE_POOL } from '../constants';
import { generateGlitchFlavor } from '../services/geminiService';

interface UpgradeModalProps {
  level: number;
  onSelect: (upgrade: Upgrade) => void;
  killCount: number;
}

const UpgradeModal: React.FC<UpgradeModalProps> = ({ level, onSelect, killCount }) => {
  const [options, setOptions] = useState<Upgrade[]>([]);
  const [flavorText, setFlavorText] = useState<string>('');

  useEffect(() => {
    // Pick 3 random unique upgrades
    const pool = [...UPGRADE_POOL];
    const choices: Upgrade[] = [];
    while (choices.length < 3 && pool.length > 0) {
        const idx = Math.floor(Math.random() * pool.length);
        choices.push(pool[idx]);
        pool.splice(idx, 1); // Remove to ensure uniqueness
    }
    setOptions(choices);

    // Flavor text fetch
    generateGlitchFlavor(level, killCount).then(setFlavorText);
  }, [level, killCount]);

  return (
    <div className="absolute inset-0 bg-black/90 flex items-center justify-center z-50 animate-fade-in">
      <div className="w-full max-w-4xl p-6 bg-gray-900 border-2 border-green-500 rounded-lg shadow-[0_0_50px_rgba(0,255,0,0.2)]">
        <h2 className="text-4xl text-green-500 font-mono font-bold text-center mb-2 animate-pulse">
            SYSTEM UPGRADE REQUIRED
        </h2>
        <p className="text-center text-green-800 font-mono mb-8 text-sm">
            {flavorText || "ANALYZING KERNEL OPTIONS..."}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {options.map((opt, idx) => (
                <button
                    key={idx}
                    onClick={() => onSelect(opt)}
                    className="group relative p-6 bg-black border border-green-800 hover:border-green-400 hover:bg-green-900/20 transition-all duration-200 text-left rounded"
                >
                    <div className="text-xs text-green-600 mb-2 font-mono uppercase tracking-widest">
                        {opt.type} // {opt.rarity}
                    </div>
                    <div className="text-xl text-green-400 font-bold mb-2 group-hover:text-white font-mono">
                        {opt.name}
                    </div>
                    <div className="text-gray-400 text-sm font-mono leading-relaxed group-hover:text-gray-300">
                        {opt.description}
                    </div>
                    <div className="absolute inset-0 border border-transparent group-hover:border-green-500/50 rounded pointer-events-none" />
                </button>
            ))}
        </div>
      </div>
    </div>
  );
};

export default UpgradeModal;
