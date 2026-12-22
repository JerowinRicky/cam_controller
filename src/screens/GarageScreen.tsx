import React from 'react';
import { ArrowLeft, Car, Wrench, Check } from 'lucide-react';
import { useGameStore, VEHICLE_SPECS } from '../stores/useGameStore';
import type { VehicleType } from '../types/game';

export const GarageScreen: React.FC = () => {
  const game = useGameStore();
  const activeVeh = game.worldVehicles.find((v) => v.id === game.activeVehicleId);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-slate-950/95 text-slate-100 p-6 overflow-y-auto">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => game.setScreen(game.gameStarted ? 'gameplay' : 'main_menu')}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm"
          >
            <ArrowLeft className="w-4 h-4 text-sky-400" />
            Back
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-wider text-sky-400">COASTAL GARAGE</h1>
            <p className="text-xs text-slate-400">
              Switch between Sedan, Sports Car, and SUV or repair vehicle damage
            </p>
          </div>
        </div>

        <button
          onClick={() => game.repairActiveVehicle()}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold"
        >
          <Wrench className="w-3.5 h-3.5" />
          Repair Active Vehicle ({Math.round(game.telemetry.damage)}% Damage)
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto w-full">
        {(Object.keys(VEHICLE_SPECS) as VehicleType[]).map((type) => {
          const spec = VEHICLE_SPECS[type];
          const isSelected = activeVeh?.type === type;
          return (
            <div
              key={type}
              className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'bg-sky-950/40 border-sky-400 shadow-lg shadow-sky-500/15'
                  : 'bg-slate-900/80 border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${spec.color}25`, border: `1px solid ${spec.color}` }}
                  >
                    <Car className="w-5 h-5" style={{ color: spec.color }} />
                  </div>
                  {isSelected && (
                    <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[11px] font-semibold">
                      <Check className="w-3 h-3" /> Active
                    </span>
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">{spec.name}</h2>
                  <p className="text-xs text-slate-400 mt-1">{spec.description}</p>
                </div>

                <div className="space-y-1.5 text-xs pt-2 border-t border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Top Speed</span>
                    <span className="font-mono text-sky-300">{spec.maxSpeedKmh} km/h</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Acceleration</span>
                    <span className="font-mono text-emerald-300">{spec.accelerationForce} N/kg</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Mass</span>
                    <span className="font-mono text-slate-300">{spec.mass} kg</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  game.selectGarageVehicle(type);
                  if (game.gameStarted) game.setScreen('gameplay');
                }}
                className={`w-full py-2.5 rounded-xl text-sm font-semibold transition ${
                  isSelected
                    ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                    : 'bg-slate-800 hover:bg-slate-700 text-white'
                }`}
              >
                {isSelected ? 'Drive This Vehicle' : 'Select Vehicle'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
