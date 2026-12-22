import React from 'react';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  FlipHorizontal,
  Hand,
  BookOpen,
  RotateCcw,
  Play,
  Sliders,
} from 'lucide-react';
import { LiveWebcamCanvas } from '../components/LiveWebcamCanvas';
import { useControlStore } from '../stores/useControlStore';
import { useGameStore } from '../stores/useGameStore';
import { useVisionStore } from '../stores/useVisionStore';
import { cameraControlEngine } from '../vision/CameraControlEngine';

export const CameraControlStudio: React.FC = () => {
  const setScreen = useGameStore((s) => s.setScreen);
  const gameStarted = useGameStore((s) => s.gameStarted);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const telemetry = useGameStore((s) => s.telemetry);
  const gameFps = useGameStore((s) => s.gameFps);

  const vision = useVisionStore();
  const control = useControlStore();

  const { hand, book, handCalibration, handConfig, steeringConfig } = vision;

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-slate-950/95 text-slate-100 p-4 md:p-5 overflow-y-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5 mb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setScreen(gameStarted ? 'gameplay' : 'main_menu')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium"
          >
            <ArrowLeft className="w-4 h-4 text-sky-400" />
            {gameStarted ? 'Back to Game' : 'Main Menu'}
          </button>
          <div>
            <h1 className="text-lg md:text-xl font-bold tracking-wider text-sky-400">
              CAMERA CONTROL STUDIO
            </h1>
            <p className="text-xs text-slate-400">
              Real-time computer vision telemetry, hand depth & physical book steering diagnostics
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Camera Selection */}
          <select
            value={vision.selectedDeviceId}
            onChange={(e) => {
              vision.setCameraState({ selectedDeviceId: e.target.value });
              if (vision.connectionStatus === 'connected') {
                void cameraControlEngine.startCamera(e.target.value);
              }
            }}
            className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 max-w-[200px]"
          >
            {vision.devices.length === 0 ? (
              <option value="">Default Webcam</option>
            ) : (
              vision.devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))
            )}
          </select>

          {vision.connectionStatus !== 'connected' ? (
            <button
              onClick={() => void cameraControlEngine.startCamera()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold"
            >
              <Camera className="w-3.5 h-3.5" />
              Start Camera
            </button>
          ) : (
            <button
              onClick={() => cameraControlEngine.stopCamera()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-xs font-semibold"
            >
              <CameraOff className="w-3.5 h-3.5" />
              Stop Camera
            </button>
          )}

          <button
            onClick={() => vision.setCameraState({ mirrored: !vision.mirrored })}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium ${
              vision.mirrored
                ? 'bg-sky-950/60 border-sky-600 text-sky-300'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            <FlipHorizontal className="w-3.5 h-3.5" />
            Mirror: {vision.mirrored ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={() => (gameStarted ? setScreen('gameplay') : startNewGame())}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold"
          >
            <Play className="w-3.5 h-3.5" />
            Drive Now
          </button>
        </div>
      </div>

      {vision.errorMessage && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-rose-950/60 border border-rose-700 text-rose-200 text-xs">
          {vision.errorMessage}
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 flex-1">
        {/* Left Column: Live Webcam + Status Bar */}
        <div className="xl:col-span-6 flex flex-col gap-3">
          <LiveWebcamCanvas className="w-full max-h-[460px]" showHand={true} showBook={true} />

          {/* Camera & Pipeline Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400 text-[11px]">Status</div>
              <div className="font-semibold text-sky-300 capitalize">{vision.connectionStatus}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400 text-[11px]">Resolution</div>
              <div className="font-mono text-slate-200">
                {vision.resolution.width}×{vision.resolution.height}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400 text-[11px]">Cam / CV FPS</div>
              <div className="font-mono text-emerald-300">
                {vision.cameraFps} / {vision.processingFps}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400 text-[11px]">Game FPS</div>
              <div className="font-mono text-sky-300">{gameFps}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400 text-[11px]">Lighting</div>
              <div className="font-semibold text-amber-300">
                {vision.lightingLabel} ({vision.lightingQuality}%)
              </div>
            </div>
          </div>

          {/* Calibration Quick Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              onClick={() => setScreen('hand_calibration')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/50 text-sky-200 text-xs font-semibold"
            >
              <Hand className="w-3.5 h-3.5" />
              Calibrate Left Hand
            </button>
            <button
              onClick={() => setScreen('book_calibration')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-200 text-xs font-semibold"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Calibrate Book
            </button>
            <button
              onClick={() => {
                vision.resetHandCalibration();
                vision.resetBookCalibration();
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Calibration
            </button>
            <button
              onClick={() => vision.resetAllConfigsToDefaults()}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium"
            >
              <Sliders className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
          </div>
        </div>

        {/* Right Column: Live Metrics & Animated Controls */}
        <div className="xl:col-span-6 grid grid-cols-1 md:grid-cols-2 gap-3 content-start">
          {/* LEFT HAND PANEL */}
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Left Hand (Accel / Brake)
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  hand.detected
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                    : 'bg-rose-950 text-rose-300 border border-rose-700'
                }`}
              >
                {hand.detected ? 'TRACKING' : 'LOST'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              <span className="text-slate-400">Confidence</span>
              <span className="font-mono text-right">{(hand.confidence * 100).toFixed(0)}%</span>
              <span className="text-slate-400">Depth Estimate</span>
              <span className="font-mono text-right text-sky-300">{hand.depthEstimate.toFixed(4)}</span>
              <span className="text-slate-400">Neutral Depth</span>
              <span className="font-mono text-right">{handCalibration.neutralDepth.toFixed(4)}</span>
              <span className="text-slate-400">Forward Disp.</span>
              <span className="font-mono text-right text-emerald-300">
                {hand.forwardDisplacement.toFixed(2)}
              </span>
              <span className="text-slate-400">Backward Disp.</span>
              <span className="font-mono text-right text-rose-300">
                {hand.backwardDisplacement.toFixed(2)}
              </span>
            </div>

            {/* Animated Accel & Brake Bars */}
            <div className="space-y-2 pt-1">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-emerald-300 font-medium">Acceleration</span>
                  <span className="font-mono">{(control.acceleration * 100).toFixed(0)}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-75"
                    style={{ width: `${control.acceleration * 100}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-rose-300 font-medium">Braking</span>
                  <span className="font-mono">{(control.braking * 100).toFixed(0)}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-75"
                    style={{ width: `${control.braking * 100}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Hand Sensitivity Sliders */}
            <div className="pt-2 border-t border-slate-800 space-y-2 text-[11px]">
              <label className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Accel Sens ({handConfig.accelerationSensitivity.toFixed(2)})</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.2}
                  step={0.05}
                  value={handConfig.accelerationSensitivity}
                  onChange={(e) =>
                    vision.updateHandConfig({ accelerationSensitivity: parseFloat(e.target.value) })
                  }
                  className="w-28 accent-sky-400"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Brake Sens ({handConfig.brakingSensitivity.toFixed(2)})</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.2}
                  step={0.05}
                  value={handConfig.brakingSensitivity}
                  onChange={(e) =>
                    vision.updateHandConfig({ brakingSensitivity: parseFloat(e.target.value) })
                  }
                  className="w-28 accent-rose-400"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Smoothing ({handConfig.smoothing.toFixed(2)})</span>
                <input
                  type="range"
                  min={0.05}
                  max={0.85}
                  step={0.05}
                  value={handConfig.smoothing}
                  onChange={(e) =>
                    vision.updateHandConfig({ smoothing: parseFloat(e.target.value) })
                  }
                  className="w-28 accent-sky-400"
                />
              </label>
            </div>
          </div>

          {/* BOOK STEERING PANEL */}
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Book Steering Wheel
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                  book.status === 'good'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                    : book.status === 'uncertain'
                    ? 'bg-amber-950 text-amber-300 border border-amber-700'
                    : 'bg-rose-950 text-rose-300 border border-rose-700'
                }`}
              >
                {book.status}
              </span>
            </div>

            {/* Rotating Virtual Steering Wheel */}
            <div className="flex items-center justify-center py-2">
              <div
                className="w-20 h-20 rounded-full border-4 border-sky-400/80 relative flex items-center justify-center bg-slate-950 shadow-lg shadow-sky-500/10 transition-transform duration-75"
                style={{ transform: `rotate(${book.relativeAngleDeg}deg)` }}
              >
                <div className="w-full h-1.5 bg-slate-600 absolute" />
                <div className="w-1.5 h-10 bg-slate-600 absolute bottom-0" />
                <div className="w-3 h-3 rounded-full bg-sky-400 z-10" />
                <div className="w-2 h-3 bg-amber-400 absolute -top-1 rounded-sm" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              <span className="text-slate-400">Confidence</span>
              <span className="font-mono text-right">{(book.confidence * 100).toFixed(0)}%</span>
              <span className="text-slate-400">Rotation Angle</span>
              <span className="font-mono text-right text-sky-300">
                {book.relativeAngleDeg.toFixed(1)}°
              </span>
              <span className="text-slate-400">Direction</span>
              <span className="font-semibold text-right uppercase text-emerald-300">
                {book.steeringDirection}
              </span>
              <span className="text-slate-400">Steering Value</span>
              <span className="font-mono text-right">{control.steering.toFixed(2)}</span>
              <span className="text-slate-400">Method</span>
              <span className="font-mono text-right text-[11px]">{book.trackingMethod}</span>
            </div>

            {/* Steering Tuners */}
            <div className="pt-2 border-t border-slate-800 space-y-2 text-[11px]">
              <label className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Sensitivity ({steeringConfig.sensitivity.toFixed(2)})</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.2}
                  step={0.05}
                  value={steeringConfig.sensitivity}
                  onChange={(e) =>
                    vision.updateSteeringConfig({ sensitivity: parseFloat(e.target.value) })
                  }
                  className="w-28 accent-emerald-400"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Dead Zone ({steeringConfig.deadZoneDeg.toFixed(1)}°)</span>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={0.5}
                  value={steeringConfig.deadZoneDeg}
                  onChange={(e) =>
                    vision.updateSteeringConfig({ deadZoneDeg: parseFloat(e.target.value) })
                  }
                  className="w-28 accent-emerald-400"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Smoothing ({steeringConfig.smoothing.toFixed(2)})</span>
                <input
                  type="range"
                  min={0.05}
                  max={0.8}
                  step={0.05}
                  value={steeringConfig.smoothing}
                  onChange={(e) =>
                    vision.updateSteeringConfig({ smoothing: parseFloat(e.target.value) })
                  }
                  className="w-28 accent-emerald-400"
                />
              </label>
            </div>
          </div>

          {/* LIVE VEHICLE TELEMETRY SUMMARY */}
          <div className="md:col-span-2 p-4 rounded-xl bg-slate-900/80 border border-slate-800">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
              Live Vehicle Output
            </h2>
            <div className="grid grid-cols-5 gap-2 text-center text-xs">
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400 text-[10px]">ACCEL</div>
                <div className="font-mono text-emerald-400 font-bold">
                  {(control.acceleration * 100).toFixed(0)}%
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400 text-[10px]">BRAKE</div>
                <div className="font-mono text-rose-400 font-bold">
                  {(control.braking * 100).toFixed(0)}%
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400 text-[10px]">STEER</div>
                <div className="font-mono text-sky-400 font-bold">
                  {control.steering.toFixed(2)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400 text-[10px]">GEAR</div>
                <div className="font-mono text-amber-300 font-bold">{telemetry.gear}</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-400 text-[10px]">SPEED</div>
                <div className="font-mono text-slate-100 font-bold">
                  {Math.round(telemetry.speedKmh)} km/h
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
