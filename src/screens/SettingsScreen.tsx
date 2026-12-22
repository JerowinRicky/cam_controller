import React from 'react';
import { ArrowLeft, Monitor, Volume2, Sun } from 'lucide-react';
import { useGameStore } from '../stores/useGameStore';
import type { WeatherType } from '../types/game';

export const SettingsScreen: React.FC = () => {
  const game = useGameStore();

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-slate-950/95 text-slate-100 p-6 overflow-y-auto">
      <div className="flex items-center gap-3 border-b border-slate-800 pb-4 mb-6">
        <button
          onClick={() => game.setScreen(game.gameStarted ? 'gameplay' : 'main_menu')}
          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm"
        >
          <ArrowLeft className="w-4 h-4 text-sky-400" />
          Back
        </button>
        <div>
          <h1 className="text-xl font-bold tracking-wider text-sky-400">
            GRAPHICS, ENVIRONMENT & AUDIO SETTINGS
          </h1>
          <p className="text-xs text-slate-400">
            Customize 3D rendering quality, coastal weather, day/night cycle, and sound levels
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto w-full">
        {/* Graphics */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-sky-300">
            <Monitor className="w-4 h-4" />
            Graphics Settings
          </div>

          <label className="flex items-center justify-between text-xs">
            <span>Dynamic Shadows</span>
            <input
              type="checkbox"
              checked={game.graphics.shadows}
              onChange={(e) => game.updateGraphics({ shadows: e.target.checked })}
              className="accent-sky-400 w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between text-xs">
            <span>Rain Particles</span>
            <input
              type="checkbox"
              checked={game.graphics.rainParticles}
              onChange={(e) => game.updateGraphics({ rainParticles: e.target.checked })}
              className="accent-sky-400 w-4 h-4"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs">
            <span className="flex justify-between">
              <span>Render Resolution Scale</span>
              <span className="font-mono text-sky-300">{game.graphics.pixelRatio.toFixed(2)}x</span>
            </span>
            <input
              type="range"
              min={0.75}
              max={2.0}
              step={0.25}
              value={game.graphics.pixelRatio}
              onChange={(e) => game.updateGraphics({ pixelRatio: parseFloat(e.target.value) })}
              className="accent-sky-400"
            />
          </label>
        </div>

        {/* Environment */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <Sun className="w-4 h-4" />
            Environment & Weather
          </div>

          <label className="flex flex-col gap-1.5 text-xs">
            <span className="flex justify-between">
              <span>Time of Day</span>
              <span className="font-mono text-amber-300">{game.timeOfDay.toFixed(1)}h</span>
            </span>
            <input
              type="range"
              min={0}
              max={23.9}
              step={0.5}
              value={game.timeOfDay}
              onChange={(e) => game.setTimeOfDay(parseFloat(e.target.value))}
              className="accent-amber-400"
            />
          </label>

          <label className="flex items-center justify-between text-xs">
            <span>Auto Day / Night Cycle</span>
            <input
              type="checkbox"
              checked={game.autoDayNight}
              onChange={(e) => game.setAutoDayNight(e.target.checked)}
              className="accent-amber-400 w-4 h-4"
            />
          </label>

          <div className="space-y-1.5 text-xs">
            <span className="text-slate-400">Weather</span>
            <div className="grid grid-cols-3 gap-2">
              {(['clear', 'rain', 'fog'] as WeatherType[]).map((w) => (
                <button
                  key={w}
                  onClick={() => game.setWeather(w)}
                  className={`py-2 rounded-lg border capitalize font-medium ${
                    game.weather === w
                      ? 'bg-sky-600/30 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Audio */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
            <Volume2 className="w-4 h-4" />
            Audio Settings
          </div>

          <label className="flex items-center justify-between text-xs">
            <span>Mute All Audio</span>
            <input
              type="checkbox"
              checked={game.audio.muted}
              onChange={(e) => game.updateAudio({ muted: e.target.checked })}
              className="accent-emerald-400 w-4 h-4"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs">
            <span className="flex justify-between">
              <span>Master Volume</span>
              <span className="font-mono">{Math.round(game.audio.masterVolume * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={game.audio.masterVolume}
              onChange={(e) => game.updateAudio({ masterVolume: parseFloat(e.target.value) })}
              className="accent-emerald-400"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs">
            <span className="flex justify-between">
              <span>Engine Sound</span>
              <span className="font-mono">{Math.round(game.audio.engineVolume * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={game.audio.engineVolume}
              onChange={(e) => game.updateAudio({ engineVolume: parseFloat(e.target.value) })}
              className="accent-emerald-400"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs">
            <span className="flex justify-between">
              <span>Coastal & Rain Ambience</span>
              <span className="font-mono">{Math.round(game.audio.environmentVolume * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={game.audio.environmentVolume}
              onChange={(e) => game.updateAudio({ environmentVolume: parseFloat(e.target.value) })}
              className="accent-emerald-400"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
