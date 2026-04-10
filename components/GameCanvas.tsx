import React, { useRef, useEffect, useState } from 'react';
import { GameEngine } from '../services/gameEngine';
import { GameState, PlayerStats } from '../types';

interface GameCanvasProps {
  onEngineInit: (engine: GameEngine) => void;
  onLevelUp: (level: number) => void;
  onOpenStore: () => void;
  onGameOver: () => void;
  gameState: GameState;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ onEngineInit, onLevelUp, onOpenStore, onGameOver, gameState }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  useEffect(() => {
    if (canvasRef.current && !engineRef.current) {
      canvasRef.current.width = window.innerWidth;
      canvasRef.current.height = window.innerHeight;
      
      const engine = new GameEngine(
          canvasRef.current,
          onLevelUp,
          onOpenStore,
          onGameOver
      );
      engineRef.current = engine;
      onEngineInit(engine);
      engine.start();
    }
  }, [onEngineInit, onLevelUp, onOpenStore, onGameOver]);

  // Handle Resize
  useEffect(() => {
      const handleResize = () => {
          if (canvasRef.current) {
              canvasRef.current.width = window.innerWidth;
              canvasRef.current.height = window.innerHeight;
          }
      };
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
  }, []);

  // React to GameState changes
  useEffect(() => {
      if (!engineRef.current) return;
      if (gameState === GameState.PLAYING) {
          engineRef.current.resume();
      } else if (gameState === GameState.PAUSED_UPGRADE) {
          engineRef.current.pause();
      } else if (gameState === GameState.PAUSED_STORE) {
          engineRef.current.pauseStore();
      } else if (gameState === GameState.GAME_OVER) {
          engineRef.current.state = GameState.GAME_OVER;
      }
  }, [gameState]);

  return (
    <canvas 
      ref={canvasRef} 
      className="absolute top-0 left-0 w-full h-full cursor-crosshair"
    />
  );
};

export default GameCanvas;
