import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Hand, RotateCcw } from 'lucide-react';
import { LiveWebcamCanvas } from '../components/LiveWebcamCanvas';
import { useGameStore } from '../stores/useGameStore';
import { useVisionStore } from '../stores/useVisionStore';
import { cameraControlEngine } from '../vision/CameraControlEngine';

export const HandCalibrationScreen: React.FC = () => {
  const setScreen = useGameStore((s) => s.setScreen);
  const previousScreen = useGameStore((s) => s.previousScreen);

  const hand = useVisionStore((s) => s.hand);
  const connectionStatus = useVisionStore((s) => s.connectionStatus);
  const setHandCalibration = useVisionStore((s) => s.setHandCalibration);
  const resetHandCalibration = useVisionStore((s) => s.resetHandCalibration);

  const [neutralDepth, setNeutralDepth] = useState<number | null>(null);
  const [forwardDepth, setForwardDepth] = useState<number | null>(null);
  const [backwardDepth, setBackwardDepth] = useState<number | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  const handleRecordNeutral = () => {
    if (!hand.detected) return;
    setNeutralDepth(hand.depthEstimate);
    setSavedBanner(false);
  };

  const handleRecordForward = () => {
    if (!hand.detected) return;
    setForwardDepth(hand.depthEstimate);
    setSavedBanner(false);
  };

  const handleRecordBackward = () => {
    if (!hand.detected) return;
    setBackwardDepth(hand.depthEstimate);
    setSavedBanner(false);
  };

  const canSave =
    neutralDepth !== null &&
    forwardDepth !== null &&
    backwardDepth !== null &&
    forwardDepth > neutralDepth + 0.01 &&
    neutralDepth > backwardDepth + 0.01;

  const handleSave = () => {
    if (neutralDepth === null || forwardDepth === null || backwardDepth === null) return;
    setHandCalibration({
      isCalibrated: true,
      neutralDepth,
      forwardThresholdDepth: forwardDepth,
      backwardThresholdDepth: backwardDepth,
      usableForwardRange: Math.max(0.025, forwardDepth - neutralDepth),
      usableBackwardRange: Math.max(0.025, neutralDepth - backwardDepth),
    });
    setSavedBanner(true);
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-slate-950/95 text-slate-100 p-5 overflow-y-auto">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setScreen(previousScreen === 'hand_calibration' ? 'studio' : previousScreen)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm"
          >
            <ArrowLeft className="w-4 h-4 text-sky-400" />
            Back
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-wide text-sky-400">
              LEFT-HAND DEPTH CALIBRATION
            </h1>
            <p className="text-xs text-slate-400">
              Calibrate neutral, push-forward (acceleration), and pull-backward (braking) hand depth.
            </p>
          </div>
        </div>
        {connectionStatus !== 'connected' && (
          <button
            onClick={() => void cameraControlEngine.startCamera()}
            className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-sm font-semibold"
          >
            Start Camera
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
        <div className="lg:col-span-7 flex flex-col gap-3">
          <LiveWebcamCanvas className="w-full max-h-[500px]" showHand={true} showBook={false} />
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Left Hand Status</div>
              <div className={`font-semibold mt-0.5 ${hand.detected ? 'text-emerald-400' : 'text-rose-400'}`}>
                {hand.detected ? `Detected (${(hand.confidence * 100).toFixed(0)}%)` : 'Not Detected'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Live Depth Estimate</div>
              <div className="font-mono text-sky-300 mt-0.5">{hand.depthEstimate.toFixed(4)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Live Accel / Brake</div>
              <div className="font-mono text-slate-200 mt-0.5">
                {(hand.acceleration * 100).toFixed(0)}% / {(hand.braking * 100).toFixed(0)}%
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
              <Hand className="w-4 h-4" />
              3-Step Guided Calibration
            </div>

            {/* Step 1 */}
            <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">1. Comfortable Neutral Position</span>
                <span className="font-mono text-sky-400">
                  {neutralDepth !== null ? neutralDepth.toFixed(4) : '—'}
                </span>
              </div>
              <button
                disabled={!hand.detected}
                onClick={handleRecordNeutral}
                className="w-full py-2 rounded-lg bg-sky-600/80 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-xs font-semibold"
              >
                Record Neutral Depth
              </button>
            </div>

            {/* Step 2 */}
            <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">2. Push Hand Forward (Max Accel)</span>
                <span className="font-mono text-emerald-400">
                  {forwardDepth !== null ? forwardDepth.toFixed(4) : '—'}
                </span>
              </div>
              <button
                disabled={!hand.detected}
                onClick={handleRecordForward}
                className="w-full py-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-xs font-semibold"
              >
                Record Forward Threshold
              </button>
            </div>

            {/* Step 3 */}
            <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">3. Pull Hand Backward (Max Brake)</span>
                <span className="font-mono text-rose-400">
                  {backwardDepth !== null ? backwardDepth.toFixed(4) : '—'}
                </span>
              </div>
              <button
                disabled={!hand.detected}
                onClick={handleRecordBackward}
                className="w-full py-2 rounded-lg bg-rose-600/80 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 text-xs font-semibold"
              >
                Record Backward Threshold
              </button>
            </div>

            {savedBanner && (
              <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Left-hand calibration saved! Return to Studio or Gameplay to test.
              </div>
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                disabled={!canSave}
                onClick={handleSave}
                className="flex-1 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-sm font-semibold"
              >
                Save Calibration
              </button>
              <button
                onClick={() => {
                  setNeutralDepth(null);
                  setForwardDepth(null);
                  setBackwardDepth(null);
                  resetHandCalibration();
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
