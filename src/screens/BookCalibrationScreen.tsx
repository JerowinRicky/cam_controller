import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw, AlertTriangle, Crosshair } from 'lucide-react';
import { LiveWebcamCanvas } from '../components/LiveWebcamCanvas';
import { useGameStore } from '../stores/useGameStore';
import { useVisionStore } from '../stores/useVisionStore';
import { cameraControlEngine } from '../vision/CameraControlEngine';
import {
  computeBookOrientationDeg,
  physicalObjectSteeringEngine,
} from '../vision/PhysicalObjectSteeringEngine';
import type { BookCorners, Point2D } from '../types/vision';

const STEP_PROMPTS = [
  'Click the TOP-LEFT (TL) corner of your book',
  'Click the TOP-RIGHT (TR) corner of your book',
  'Click the BOTTOM-RIGHT (BR) corner of your book',
  'Click the BOTTOM-LEFT (BL) corner of your book',
];

const CORNER_NAMES = ['Top-Left', 'Top-Right', 'Bottom-Right', 'Bottom-Left'];

export const BookCalibrationScreen: React.FC = () => {
  const setScreen = useGameStore((s) => s.setScreen);
  const previousScreen = useGameStore((s) => s.previousScreen);
  const connectionStatus = useVisionStore((s) => s.connectionStatus);
  const mirrored = useVisionStore((s) => s.mirrored);
  const opencvReady = useVisionStore((s) => s.opencvReady);

  const [corners, setCorners] = useState<Point2D[]>([]);
  const [reselectIdx, setReselectIdx] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const validation = useMemo(() => {
    if (corners.length < 4) return { valid: false, reason: 'Mark all 4 corners to validate.' };
    return physicalObjectSteeringEngine.validateBookCorners(
      corners as BookCorners,
      cameraControlEngine.getVideoElement()
    );
  }, [corners]);

  const previewAngle = useMemo(() => {
    if (corners.length < 4) return 0;
    return computeBookOrientationDeg(corners as BookCorners, mirrored);
  }, [corners, mirrored]);

  const handleCanvasClick = (pt: Point2D) => {
    setStatusMessage(null);
    if (reselectIdx !== null) {
      const next = [...corners];
      next[reselectIdx] = pt;
      setCorners(next);
      setReselectIdx(null);
      return;
    }
    if (corners.length < 4) {
      setCorners([...corners, pt]);
    }
  };

  const handleCornerDrag = (idx: number, pt: Point2D) => {
    setStatusMessage(null);
    const next = [...corners];
    next[idx] = pt;
    setCorners(next);
  };

  const handleConfirm = () => {
    const video = cameraControlEngine.getVideoElement();
    if (!video || corners.length !== 4) return;
    const ok = physicalObjectSteeringEngine.calibrateBook(corners as BookCorners, video);
    if (ok) {
      setScreen(previousScreen === 'book_calibration' ? 'studio' : previousScreen);
    } else {
      setStatusMessage('Calibration failed validation. Please adjust the 4 corners.');
    }
  };

  const handleReset = () => {
    setCorners([]);
    setReselectIdx(null);
    setStatusMessage(null);
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-slate-950/95 text-slate-100 p-5 overflow-y-auto">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setScreen(previousScreen === 'book_calibration' ? 'studio' : previousScreen)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm"
          >
            <ArrowLeft className="w-4 h-4 text-sky-400" />
            Back
          </button>
          <div>
            <h1 className="text-xl font-bold tracking-wide text-sky-400">
              PHYSICAL BOOK STEERING CALIBRATION
            </h1>
            <p className="text-xs text-slate-400">
              Hold a rectangular book in your right hand, keep all 4 corners visible and well-lit.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {connectionStatus !== 'connected' && (
            <button
              onClick={() => void cameraControlEngine.startCamera()}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-sm font-semibold"
            >
              Start Camera
            </button>
          )}
          <span
            className={`px-3 py-1 rounded-full text-xs font-medium border ${
              opencvReady
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                : 'bg-amber-950/60 border-amber-700 text-amber-300'
            }`}
          >
            {opencvReady ? 'OpenCV Ready' : 'Loading OpenCV...'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
        {/* Left: Interactive Camera Feed */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          <div className="px-4 py-2.5 rounded-lg bg-sky-950/50 border border-sky-700/60 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-sky-200">
              <Crosshair className="w-4 h-4 text-sky-400" />
              {reselectIdx !== null
                ? `Click new position for ${CORNER_NAMES[reselectIdx]} corner`
                : corners.length < 4
                ? STEP_PROMPTS[corners.length]
                : 'Hold book in comfortable neutral position, drag corners to fine-tune, then Confirm.'}
            </div>
            <span className="text-xs text-slate-400">{corners.length} / 4 corners</span>
          </div>

          <LiveWebcamCanvas
            className="w-full max-h-[540px]"
            showHand={false}
            showBook={false}
            interactiveCorners={corners}
            onCanvasClick={handleCanvasClick}
            onCornerDrag={handleCornerDrag}
            selectedCornerIndex={reselectIdx}
          />
        </div>

        {/* Right: Coordinates, Validation & Controls */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
              Selected Corner Coordinates
            </h2>
            <div className="space-y-2">
              {CORNER_NAMES.map((name, idx) => {
                const pt = corners[idx];
                return (
                  <div
                    key={name}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-sky-300">{name}</span>
                      <div className="text-slate-400 font-mono">
                        {pt ? `x: ${(pt.x * 100).toFixed(1)}%  y: ${(pt.y * 100).toFixed(1)}%` : 'Not marked'}
                      </div>
                    </div>
                    {pt && (
                      <button
                        onClick={() => setReselectIdx(idx)}
                        className={`px-2.5 py-1 rounded border text-xs ${
                          reselectIdx === idx
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        Re-select
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Virtual Neutral Steering Preview */}
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
              Reference Orientation Preview
            </h2>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Initial Book Angle</span>
              <span className="font-mono text-sky-300">{previewAngle.toFixed(1)}°</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Initialized Steering</span>
              <span className="font-mono text-emerald-300">0.00 (Center)</span>
            </div>
          </div>

          {/* Validation Status */}
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              validation.valid
                ? 'bg-emerald-950/40 border-emerald-700/70 text-emerald-200'
                : 'bg-amber-950/40 border-amber-700/70 text-amber-200'
            }`}
          >
            {validation.valid ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            )}
            <span>
              {statusMessage ||
                (validation.valid
                  ? 'Book boundary & image quality verified. Ready to calibrate!'
                  : validation.reason)}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5 mt-auto">
            <button
              disabled={!validation.valid || connectionStatus !== 'connected'}
              onClick={handleConfirm}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 font-semibold text-sm transition"
            >
              Confirm & Save Neutral Reference
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleReset}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Points
              </button>
              <button
                onClick={() => setScreen(previousScreen === 'book_calibration' ? 'studio' : previousScreen)}
                className="py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
