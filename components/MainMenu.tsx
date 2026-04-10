import React from 'react';

interface MainMenuProps {
  onStart: () => void;
  lastRunKills: number;
}

const MainMenu: React.FC<MainMenuProps> = ({ onStart, lastRunKills }) => {
  return (
    <div className="absolute inset-0 bg-black flex flex-col items-center justify-center z-50">
      <div className="max-w-2xl text-center space-y-8">
        <h1 className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-b from-green-400 to-green-900 animate-pulse tracking-tighter"
            style={{ fontFamily: 'Courier New' }}>
            SYSTEM<br/>PURGE
        </h1>
        
        <p className="text-green-600 font-mono text-lg tracking-widest">
            INFINITE RUNTIME ENVIRONMENT
        </p>

        {lastRunKills > 0 && (
            <div className="bg-red-900/20 border border-red-900 p-4 rounded inline-block">
                <p className="text-red-500 font-mono">
                    PREVIOUS SESSION TERMINATED<br/>
                    FILES PURGED: {lastRunKills}
                </p>
            </div>
        )}

        <button 
            onClick={onStart}
            className="px-12 py-4 bg-green-600 hover:bg-green-500 text-black font-bold text-xl font-mono rounded shadow-[0_0_20px_rgba(0,255,0,0.4)] transition-all hover:scale-105"
        >
            INITIATE_BOOT_SEQUENCE()
        </button>

        <div className="text-gray-600 text-xs font-mono mt-12">
            CONTROLS: WASD / ARROWS TO MOVE
            <br/>
            AUTO-TARGETING ENABLED
        </div>
      </div>
    </div>
  );
};

export default MainMenu;
