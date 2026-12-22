import React, { useEffect, useRef } from 'react';
import { useVisionStore } from '../stores/useVisionStore';
import { cameraControlEngine } from '../vision/CameraControlEngine';
import type { BookCorners, Point2D } from '../types/vision';

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const CORNER_LABELS = ['TL', 'TR', 'BR', 'BL'];

interface LiveWebcamCanvasProps {
  className?: string;
  showHand?: boolean;
  showBook?: boolean;
  interactiveCorners?: Point2D[];
  onCanvasClick?: (normPt: Point2D) => void;
  onCornerDrag?: (index: number, normPt: Point2D) => void;
  selectedCornerIndex?: number | null;
}

export const LiveWebcamCanvas: React.FC<LiveWebcamCanvasProps> = ({
  className = '',
  showHand = true,
  showBook = true,
  interactiveCorners,
  onCanvasClick,
  onCornerDrag,
  selectedCornerIndex = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingIdxRef = useRef<number | null>(null);

  useEffect(() => {
    let rafId = 0;

    const renderOverlay = () => {
      const canvas = canvasRef.current;
      const video = cameraControlEngine.getVideoElement();
      const state = useVisionStore.getState();

      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Draw live video frame
          if (video && video.readyState >= 2 && state.connectionStatus === 'connected') {
            ctx.save();
            if (state.mirrored) {
              ctx.translate(w, 0);
              ctx.scale(-1, 1);
            }
            ctx.drawImage(video, 0, 0, w, h);
            ctx.restore();
          } else {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#64748b';
            ctx.font = '600 15px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
              state.connectionStatus === 'initializing'
                ? 'Initializing camera...'
                : 'Camera offline — Click "Start Camera"',
              w / 2,
              h / 2
            );
          }

          const toCanvas = (p: Point2D) => ({
            x: (state.mirrored ? 1 - p.x : p.x) * w,
            y: p.y * h,
          });

          // Draw Left-Hand Skeleton
          if (showHand && state.hand.detected && state.hand.landmarks.length === 21) {
            const lms = state.hand.landmarks;
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
            ctx.lineWidth = 2.2;
            for (const [a, b] of HAND_CONNECTIONS) {
              const pa = toCanvas(lms[a]);
              const pb = toCanvas(lms[b]);
              ctx.beginPath();
              ctx.moveTo(pa.x, pa.y);
              ctx.lineTo(pb.x, pb.y);
              ctx.stroke();
            }

            // Landmarks
            for (let i = 0; i < lms.length; i++) {
              const p = toCanvas(lms[i]);
              ctx.fillStyle = i === 0 ? '#f59e0b' : '#38bdf8';
              ctx.beginPath();
              ctx.arc(p.x, p.y, i === 0 ? 5.5 : 3.2, 0, Math.PI * 2);
              ctx.fill();
            }

            // Palm center highlight
            if (state.hand.palmCenter) {
              const pc = toCanvas(state.hand.palmCenter);
              ctx.strokeStyle = '#22d3ee';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(pc.x, pc.y, 11, 0, Math.PI * 2);
              ctx.stroke();
            }
          }

          // Draw Reference Book Outline (dashed)
          if (showBook && state.bookCalibration.isCalibrated && state.bookCalibration.referenceCorners) {
            const ref = state.bookCalibration.referenceCorners;
            ctx.save();
            ctx.setLineDash([6, 5]);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ref.forEach((pt, idx) => {
              const cp = toCanvas(pt);
              if (idx === 0) ctx.moveTo(cp.x, cp.y);
              else ctx.lineTo(cp.x, cp.y);
            });
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }

          // Draw Live Tracked Book Quadrilateral
          if (showBook && state.book.corners && !interactiveCorners) {
            const corners: BookCorners = state.book.corners;
            const color =
              state.book.status === 'good'
                ? '#22c55e'
                : state.book.status === 'uncertain'
                ? '#eab308'
                : '#ef4444';

            ctx.strokeStyle = color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            corners.forEach((pt, idx) => {
              const cp = toCanvas(pt);
              if (idx === 0) ctx.moveTo(cp.x, cp.y);
              else ctx.lineTo(cp.x, cp.y);
            });
            ctx.closePath();
            ctx.stroke();

            // Fill subtle tint
            ctx.fillStyle =
              state.book.status === 'good'
                ? 'rgba(34, 197, 94, 0.10)'
                : 'rgba(234, 179, 8, 0.12)';
            ctx.fill();

            // Steering reference line (center -> top edge midpoint)
            if (state.book.center) {
              const ctr = toCanvas(state.book.center);
              const tl = toCanvas(corners[0]);
              const tr = toCanvas(corners[1]);
              const topMid = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 };

              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.moveTo(ctr.x, ctr.y);
              ctx.lineTo(topMid.x, topMid.y);
              ctx.stroke();

              ctx.fillStyle = '#38bdf8';
              ctx.beginPath();
              ctx.arc(ctr.x, ctr.y, 5, 0, Math.PI * 2);
              ctx.fill();
            }

            // Corner markers & labels
            corners.forEach((pt, idx) => {
              const cp = toCanvas(pt);
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(cp.x, cp.y, 6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 11px Inter, sans-serif';
              ctx.fillText(CORNER_LABELS[idx], cp.x + 8, cp.y - 6);
            });
          }

          // Draw Interactive Calibration Corners
          if (interactiveCorners && interactiveCorners.length > 0) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            interactiveCorners.forEach((pt, idx) => {
              const cp = toCanvas(pt);
              if (idx === 0) ctx.moveTo(cp.x, cp.y);
              else ctx.lineTo(cp.x, cp.y);
            });
            if (interactiveCorners.length === 4) {
              ctx.closePath();
              ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
              ctx.fill();
            }
            ctx.stroke();

            interactiveCorners.forEach((pt, idx) => {
              const cp = toCanvas(pt);
              const isSelected = selectedCornerIndex === idx;
              ctx.fillStyle = isSelected ? '#f59e0b' : '#22d3ee';
              ctx.beginPath();
              ctx.arc(cp.x, cp.y, isSelected ? 9 : 7, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 2;
              ctx.stroke();

              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 12px Inter, sans-serif';
              ctx.fillText(CORNER_LABELS[idx], cp.x + 10, cp.y - 8);
            });
          }
        }
      }

      rafId = requestAnimationFrame(renderOverlay);
    };

    rafId = requestAnimationFrame(renderOverlay);
    return () => cancelAnimationFrame(rafId);
  }, [showHand, showBook, interactiveCorners, selectedCornerIndex]);

  const getNormPoint = (e: React.MouseEvent<HTMLCanvasElement>): Point2D => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const rawX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const rawY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const mirrored = useVisionStore.getState().mirrored;
    return {
      x: mirrored ? 1 - rawX : rawX,
      y: rawY,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!interactiveCorners && !onCanvasClick) return;
    const pt = getNormPoint(e);

    if (interactiveCorners && onCornerDrag) {
      for (let i = 0; i < interactiveCorners.length; i++) {
        const dist = Math.hypot(interactiveCorners[i].x - pt.x, interactiveCorners[i].y - pt.y);
        if (dist < 0.04) {
          draggingIdxRef.current = i;
          return;
        }
      }
    }

    if (onCanvasClick) {
      onCanvasClick(pt);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (draggingIdxRef.current !== null && onCornerDrag) {
      const pt = getNormPoint(e);
      onCornerDrag(draggingIdxRef.current, pt);
    }
  };

  const handleMouseUp = () => {
    draggingIdxRef.current = null;
  };

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={480}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className={`rounded-xl border border-slate-700/70 bg-slate-950 object-contain ${
        onCanvasClick || onCornerDrag ? 'cursor-crosshair' : ''
      } ${className}`}
    />
  );
};
