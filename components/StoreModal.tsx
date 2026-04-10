import React from 'react';
import { STORE_ITEMS } from '../constants';
import { PlayerStats } from '../types';

interface StoreModalProps {
  gold: number;
  onPurchase: (item: typeof STORE_ITEMS[number]) => void;
  onClose: () => void;
}

const StoreModal: React.FC<StoreModalProps> = ({ gold, onPurchase, onClose }) => {
  return (
    <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-gray-900 border-2 border-yellow-500 rounded-xl p-4 sm:p-6 max-w-4xl w-full max-h-[95vh] flex flex-col shadow-[0_0_30px_rgba(234,179,8,0.2)]">
        <div className="flex justify-between items-center mb-4 border-b border-yellow-500/30 pb-2 flex-shrink-0">
          <div>
            <h2 className="text-xl sm:text-3xl font-bold text-yellow-500 font-mono tracking-tighter">KERNEL_STORE</h2>
            <p className="text-yellow-700 text-[10px] sm:text-xs font-mono">EXCHANGE_CURRENCY_FOR_OPTIMIZATIONS</p>
          </div>
          <div className="text-right">
            <div className="text-lg sm:text-2xl font-bold text-yellow-400 font-mono">{gold}G</div>
            <div className="text-[10px] sm:text-xs text-yellow-700 font-mono">AVAILABLE_CREDITS</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 mb-4 overflow-y-auto pr-1 sm:pr-2 flex-1 min-h-0">
          {STORE_ITEMS.map((item) => {
            const canAfford = gold >= item.cost;
            return (
              <button
                key={item.id}
                disabled={!canAfford}
                onClick={() => onPurchase(item)}
                className={`flex flex-col justify-between p-2 sm:p-3 border rounded-lg transition-all text-left h-full ${
                  canAfford 
                    ? 'border-yellow-500/50 hover:bg-yellow-500/10 hover:border-yellow-500 cursor-pointer' 
                    : 'border-gray-700 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex justify-between items-start w-full mb-1 sm:mb-2">
                  <h3 className="text-sm sm:text-base font-bold text-white font-mono leading-tight">{item.name}</h3>
                  <div className={`text-sm sm:text-base font-bold font-mono ml-2 ${canAfford ? 'text-yellow-400' : 'text-gray-500'}`}>
                    {item.cost}G
                  </div>
                </div>
                <p className="text-gray-400 text-xs sm:text-sm font-mono leading-snug">{item.description}</p>
              </button>
            );
          })}
        </div>

        <div className="flex justify-center flex-shrink-0 mt-2">
          <button
            onClick={onClose}
            className="px-8 py-3 bg-gray-800 border border-gray-600 text-gray-400 font-mono rounded hover:bg-gray-700 hover:text-white transition-colors"
          >
            RESUME_EXECUTION [ESC]
          </button>
        </div>
        
        <p className="text-center text-[10px] text-gray-600 mt-4 font-mono">
          PRESS 'B' OR CLICK RESUME TO EXIT STORE
        </p>
      </div>
    </div>
  );
};

export default StoreModal;
