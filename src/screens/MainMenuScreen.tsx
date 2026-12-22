import React, { useState } from 'react';
import { Play, Camera, Car, Settings, BookOpen, Hand, Sparkles } from 'lucide-react';
import { useGameStore, VEHICLE_SPECS } from '../stores/useGameStore';
import { useVisionStore } from '../stores/useVisionStore';
import type { VehicleType } from '../types/game';
import { cameraControlEngine } from '../vision/CameraControlEngine';
import { soundEngine } from '../audio/SoundEngine';

export const MainMenuScreen: React.FC = () => {
  const startNewGame = useGameStore((s) => s.startNewGame);
  const setScreen = useGameStore((s) => s.setScreen);
  const connectionStatus = useVisionStore((s) => s.connectionStatus);
  const handCalibrated = useVisionStore((s) => s.handCalibration.isCalibrated);
  const bookCalibrated = useVisionStore((s) => s.bookCalibration.isCalibrated);

  const [selectedVehicle, setSelectedVehicle] = useState<VehicleType>('sedan');

  const handleStart = async () => {
    soundEngine.start();
    if (connectionStatus !== 'connected') {
      void cameraControlEngine.startCamera();
    }
    startNewGame(selectedVehicle);
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-gradient-to-br from-slate-950/92 via-slate-900/85 to-sky-950/85 backdrop-blur-md p-6 overflow-y-auto">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left Hero */}
        <div className="lg:col-span-7 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-xs font-semibold tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            WEBCAM-POWERED 3D OPEN-WORLD DRIVING
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white">
            GESTURE <span className="text-sky-400">DRIVE</span>
          </h1>
          <p className="text-slate-300 text-sm md:text-base leading-relaxed max-w-xl">
            Drive through a dynamic coastal city using real-time computer vision. Push or pull your{' '}
            <span className="text-emerald-300 font-semibold">left hand</span> to accelerate and brake, and rotate a{' '}
            <span className="text-sky-300 font-semibold">physical book</span> in your right hand as your steering wheel.
          </p>

          {/* Calibration Readiness */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400">Webcam</span>
              <span className={connectionStatus === 'connected' ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                {connectionStatus === 'connected' ? 'Connected' : 'Ready to Start'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400">Left Hand</span>
              <span className={handCalibrated ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                {handCalibrated ? 'Calibrated' : 'Default'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400">Book Wheel</span>
              <span className={bookCalibrated ? 'text-emerald-400 font-semibold' : 'text-rose-400'}>
                {bookCalibrated ? 'Calibrated' : 'Needs Setup'}
              </span>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              onClick={() => void handleStart()}
              className="flex items-center gap-2 px-6 py-3.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm shadow-lg shadow-sky-500/25 transition"
            >
              <Play className="w-4 h-4 fill-current" />
              New Game — Enter City
            </button>
            <button
              onClick={() => {
                if (connectionStatus !== 'connected') void cameraControlEngine.startCamera();
                setScreen('studio');
              }}
              className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-sky-300 font-semibold text-sm transition"
            >
              <Camera className="w-4 h-4" />
              Camera Control Studio
            </button>
          </div>

          {/* Secondary Quick Links */}
          <div className="flex flex-wrap gap-2.5 text-xs">
            <button
              onClick={() => {
                if (connectionStatus !== 'connected') void cameraControlEngine.startCamera();
                setScreen('book_calibration');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
              Calibrate Book
            </button>
            <button
              onClick={() => {
                if (connectionStatus !== 'connected') void cameraControlEngine.startCamera();
                setScreen('hand_calibration');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200"
            >
              <Hand className="w-3.5 h-3.5 text-sky-400" />
              Calibrate Left Hand
            </button>
            <button
              onClick={() => setScreen('garage')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200"
            >
              <Car className="w-3.5 h-3.5 text-amber-400" />
              Garage
            </button>
            <button
              onClick={() => setScreen('settings')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200"
            >
              <Settings className="w-3.5 h-3.5 text-slate-400" />
              Settings
            </button>
          </div>
        </div>

        {/* Right: Starting Vehicle Selector */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-slate-900/85 border border-slate-800 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Select Starting Vehicle
          </h2>
          <div className="space-y-2.5">
            {(Object.keys(VEHICLE_SPECS) as VehicleType[]).map((type) => {
              const spec = VEHICLE_SPECS[type];
              const active = selectedVehicle === type;
              return (
                <button
                  key={type}
                  onClick={() => setSelectedVehicle(type)}
                  className={`w-full text-left p-3.5 rounded-xl border transition ${
                    active
                      ? 'bg-sky-950/50 border-sky-400 shadow-md shadow-sky-500/10'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white">{spec.name}</span>
                    <span className="text-[11px] font-mono text-sky-300">
                      {spec.maxSpeedKmh} km/h
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{spec.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
