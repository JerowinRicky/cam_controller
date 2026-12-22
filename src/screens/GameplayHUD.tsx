import React, { useState } from 'react';
import {
  AlertOctagon,
  Camera,
  Car,
  CloudRain,
  Footprints,
  Lightbulb,
  OctagonX,
  Settings,
  Sun,
  Moon,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Wrench,
} from 'lucide-react';
import { LiveWebcamCanvas } from '../components/LiveWebcamCanvas';
import { useControlStore } from '../stores/useControlStore';
import { useGameStore, VEHICLE_SPECS } from '../stores/useGameStore';
import { useVisionStore } from '../stores/useVisionStore';

export const GameplayHUD: React.FC = () => {
  const game = useGameStore();
  const control = useControlStore();
  const vision = useVisionStore();
  const [showPip, setShowPip] = useState(true);

  const activeVeh = game.worldVehicles.find((v) => v.id === game.activeVehicleId);
  const nearbyVeh = game.worldVehicles.find((v) => v.id === game.nearbyVehicleId);
  const isNight = game.timeOfDay < 6.5 || game.timeOfDay > 18.5;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Mode, FPS & Navigation */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-slate-800 text-xs flex items-center gap-3">
            <span className="font-bold text-sky-400 tracking-wider">GESTURE DRIVE</span>
            <span className="text-slate-500">|</span>
            <span className="font-mono text-emerald-300">Game: {game.gameFps} FPS</span>
            <span className="font-mono text-sky-300">CV: {vision.processingFps} FPS</span>
          </div>

          <button
            onClick={() => game.setScreen('studio')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-900 backdrop-blur-md border border-sky-500/40 text-sky-300 text-xs font-semibold"
          >
            <Camera className="w-3.5 h-3.5" />
            Camera Studio
          </button>
          <button
            onClick={() => game.setScreen('garage')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-900 backdrop-blur-md border border-slate-700 text-slate-200 text-xs font-medium"
          >
            <Wrench className="w-3.5 h-3.5 text-amber-400" />
            Garage
          </button>
          <button
            onClick={() => game.setScreen('settings')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-900 backdrop-blur-md border border-slate-700 text-slate-200 text-xs font-medium"
          >
            <Settings className="w-3.5 h-3.5" />
            Settings
          </button>

          {/* Quick Day/Night & Weather */}
          <button
            onClick={() => game.setTimeOfDay(isNight ? 14.5 : 22.0)}
            className="p-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-slate-700 text-amber-300"
            title="Toggle Day / Night"
          >
            {isNight ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() =>
              game.setWeather(
                game.weather === 'clear' ? 'rain' : game.weather === 'rain' ? 'fog' : 'clear'
              )
            }
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-slate-700 text-xs text-sky-200 capitalize"
            title="Cycle Weather"
          >
            <CloudRain className="w-3.5 h-3.5" />
            {game.weather}
          </button>
        </div>

        {/* Top-Right: Live Webcam PiP + Emergency Stop */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPip(!showPip)}
              className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-700 text-[11px] text-slate-300"
            >
              {showPip ? 'Hide Cam' : 'Show Cam'}
            </button>
            {control.emergencyStopActive ? (
              <button
                onClick={() => control.releaseEmergencyStop()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg"
              >
                Release E-Stop
              </button>
            ) : (
              <button
                onClick={() => control.triggerEmergencyStop()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg"
              >
                <OctagonX className="w-3.5 h-3.5" />
                EMERGENCY STOP
              </button>
            )}
          </div>

          {showPip && (
            <div className="w-56 rounded-xl overflow-hidden shadow-2xl border border-slate-700/80 bg-slate-950/90">
              <LiveWebcamCanvas className="w-full h-40" showHand={true} showBook={true} />
              <div className="px-2.5 py-1 flex items-center justify-between text-[10px] bg-slate-950/90">
                <span className={vision.hand.detected ? 'text-emerald-400' : 'text-rose-400'}>
                  Hand: {vision.hand.detected ? 'OK' : 'LOST'}
                </span>
                <span
                  className={
                    vision.book.status === 'good'
                      ? 'text-emerald-400'
                      : vision.book.status === 'uncertain'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }
                >
                  Book: {vision.book.status.toUpperCase()}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Center Safety Warning Banner */}
      {control.safetyWarning && (
        <div className="self-center px-4 py-2 rounded-xl bg-amber-950/85 border border-amber-500/70 text-amber-200 text-xs font-semibold flex items-center gap-2 backdrop-blur-md">
          <AlertOctagon className="w-4 h-4 text-amber-400" />
          {control.safetyWarning}
        </div>
      )}

      {/* Bottom HUD: Driving vs Walking */}
      {game.playerMode === 'driving' ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          {/* Bottom-Left: Input Telemetry & Vehicle Actions */}
          <div className="pointer-events-auto p-3.5 rounded-2xl bg-slate-950/80 backdrop-blur-md border border-slate-800 space-y-2.5 min-w-[270px]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">
                {activeVeh ? VEHICLE_SPECS[activeVeh.type].name : 'Vehicle'}
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Damage: {Math.round(game.telemetry.damage)}%
              </span>
            </div>

            {/* Accel & Brake Bars */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <div className="flex justify-between text-emerald-300 mb-0.5">
                  <span>ACCEL</span>
                  <span className="font-mono">{(control.acceleration * 100).toFixed(0)}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${control.acceleration * 100}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-rose-300 mb-0.5">
                  <span>BRAKE</span>
                  <span className="font-mono">{(control.braking * 100).toFixed(0)}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-rose-500 transition-all duration-75"
                    style={{ width: `${control.braking * 100}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Accessible On-Screen Controls (No keyboard required) */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                onClick={() => control.setReverseMode(!control.reverseMode)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                  control.reverseMode
                    ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {control.reverseMode ? 'GEAR: R' : 'GEAR: D'}
              </button>
              <button
                onClick={() => control.setHandbrake(!control.handbrake)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                  control.handbrake
                    ? 'bg-rose-500/25 border-rose-400 text-rose-300'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                HANDBRAKE
              </button>
              <button
                onClick={() => game.toggleHeadlights()}
                className={`p-1.5 rounded-lg border ${
                  game.telemetry.headlightsOn
                    ? 'bg-sky-500/25 border-sky-400 text-sky-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
                title="Headlights"
              >
                <Lightbulb className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => game.toggleLeftIndicator()}
                className={`p-1.5 rounded-lg border ${
                  game.telemetry.leftIndicator
                    ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
                title="Left Indicator"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => game.toggleRightIndicator()}
                className={`p-1.5 rounded-lg border ${
                  game.telemetry.rightIndicator
                    ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
                title="Right Indicator"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => game.exitVehicle()}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold ml-auto"
              >
                <Footprints className="w-3.5 h-3.5" />
                Exit Car
              </button>
            </div>
          </div>

          {/* Bottom-Right: Digital Speedometer & Virtual Steering Wheel */}
          <div className="p-4 rounded-2xl bg-slate-950/80 backdrop-blur-md border border-slate-800 flex items-center gap-5">
            <div className="flex flex-col items-center">
              <div
                className="w-14 h-14 rounded-full border-3 border-sky-400 relative flex items-center justify-center bg-slate-900 transition-transform duration-75"
                style={{ transform: `rotate(${control.steeringAngleDeg}deg)` }}
              >
                <div className="w-full h-1 bg-slate-600 absolute" />
                <div className="w-1 h-7 bg-slate-600 absolute bottom-0" />
                <div className="w-2 h-2.5 bg-amber-400 absolute -top-1 rounded-sm" />
              </div>
              <span className="text-[10px] font-mono text-sky-300 mt-1">
                {control.steeringAngleDeg.toFixed(0)}°
              </span>
            </div>

            <div className="text-right">
              <div className="flex items-baseline justify-end gap-1.5">
                <span className="text-4xl font-black font-mono text-white">
                  {Math.round(game.telemetry.speedKmh)}
                </span>
                <span className="text-xs text-sky-400 font-semibold">KM/H</span>
              </div>
              <div className="flex items-center justify-end gap-3 text-xs font-mono text-slate-400 mt-1">
                <span>GEAR: <strong className="text-amber-300">{game.telemetry.gear}</strong></span>
                <span>{game.telemetry.rpm} RPM</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* WALKING HUD */
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="pointer-events-auto p-3.5 rounded-2xl bg-slate-950/85 backdrop-blur-md border border-slate-800 space-y-2">
            <div className="text-xs font-bold text-sky-400 flex items-center gap-1.5">
              <Footprints className="w-4 h-4" />
              WALKING MODE (Push Left Hand or Use Pad)
            </div>
            <div className="grid grid-cols-3 gap-1.5 w-36">
              <div />
              <button
                onMouseDown={() => control.setWalkInput(1, 0, false)}
                onMouseUp={() => control.setWalkInput(0, 0, false)}
                onMouseLeave={() => control.setWalkInput(0, 0, false)}
                className="p-2.5 rounded-lg bg-slate-800 hover:bg-sky-600 flex justify-center"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <div />
              <button
                onMouseDown={() => control.setWalkInput(0, -1, false)}
                onMouseUp={() => control.setWalkInput(0, 0, false)}
                onMouseLeave={() => control.setWalkInput(0, 0, false)}
                className="p-2.5 rounded-lg bg-slate-800 hover:bg-sky-600 flex justify-center"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                onMouseDown={() => control.setWalkInput(1, 0, true)}
                onMouseUp={() => control.setWalkInput(0, 0, false)}
                onMouseLeave={() => control.setWalkInput(0, 0, false)}
                className="p-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-[10px] font-bold"
              >
                RUN
              </button>
              <button
                onMouseDown={() => control.setWalkInput(0, 1, false)}
                onMouseUp={() => control.setWalkInput(0, 0, false)}
                onMouseLeave={() => control.setWalkInput(0, 0, false)}
                className="p-2.5 rounded-lg bg-slate-800 hover:bg-sky-600 flex justify-center"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {nearbyVeh && (
            <button
              onClick={() => game.enterVehicle(nearbyVeh.id)}
              className="pointer-events-auto flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-xl shadow-emerald-500/25 animate-pulse"
            >
              <Car className="w-5 h-5" />
              Enter {VEHICLE_SPECS[nearbyVeh.type].name}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
