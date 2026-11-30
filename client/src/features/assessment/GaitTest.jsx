import { useCallback, useRef, useState } from 'react';
import TestShell from './TestShell.jsx';
import CameraPanel from './CameraPanel.jsx';
import { loadPoseLandmarker } from '../../lib/mediapipe.js';
import { GaitTracker } from '../../lib/gaitFeatures.js';
import useVisionRecorder from '../../hooks/useVisionRecorder.js';

const DURATION = 22; // seconds — matches the original gait task spec

/** Pose skeleton edges to draw on the overlay. */
const POSE_CONNECTIONS = [
  // Torso
  [11, 12], [11, 23], [12, 24], [23, 24],
  // Left arm
  [11, 13], [13, 15],
  // Right arm
  [12, 14], [14, 16],
  // Left leg
  [23, 25], [25, 27],
  // Right leg
  [24, 26], [26, 28],
];

/** Draw the visible pose skeleton on the overlay canvas. */
function drawPose(ctx, lm, canvas) {
  if (!lm || lm.length === 0) return;

  ctx.strokeStyle = 'rgba(91, 43, 217, 0.80)';
  ctx.lineWidth = 2;

  for (const [a, b] of POSE_CONNECTIONS) {
    if (!lm[a] || !lm[b]) continue;
    ctx.beginPath();
    ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height);
    ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height);
    ctx.stroke();
  }

  // Highlight ankles and hips
  const highlights = [23, 24, 27, 28];
  for (const i of highlights) {
    if (!lm[i]) continue;
    ctx.fillStyle = i >= 27 ? '#2563EB' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(lm[i].x * canvas.width, lm[i].y * canvas.height, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export default function GaitTest({ onComplete, onSkip, initial }) {
  const trackerRef = useRef(null);
  const [result, setResult] = useState(initial || null);

  const handleResult = useCallback((res, ts) => {
    const tracker = trackerRef.current;
    if (!tracker) return;
    tracker.push(res, ts);
  }, []);

  const handleDraw = useCallback((ctx, res, canvas) => {
    const lm = res?.landmarks?.[0];
    if (lm) drawPose(ctx, lm, canvas);
  }, []);

  const handleComplete = useCallback(() => {
    const tracker = trackerRef.current;
    if (!tracker) return;

    const features = tracker.finish();
    const quality = tracker.quality();
    const payload = { features, quality, durationSec: features.durationSec };

    setResult(payload);
    onComplete(payload, tracker.isUsable ? null : 'lowData');
  }, [onComplete]);

  const recorder = useVisionRecorder({
    loadLandmarker: loadPoseLandmarker,
    onResult: handleResult,
    onDraw: handleDraw,
    durationSec: DURATION,
    onComplete: handleComplete,
  });

  const start = async () => {
    trackerRef.current = new GaitTracker();
    setResult(null);
    await recorder.start();
  };

  const retake = () => {
    setResult(null);
    recorder.reset();
  };

  const prompt = recorder.isRecording
    ? {
        step: `Gait capture · ${Math.ceil(DURATION - recorder.elapsed)}s left`,
        action: 'March in place',
        hint: 'Lift each knee to hip height, let your arms swing naturally',
      }
    : {
        step: 'Gait analysis',
        action: 'March in place for 22 seconds',
        hint: 'Step back so your full body — head to feet — is in frame',
      };

  return (
    <TestShell
      title="Gait & Movement Test"
      intro="Measures step cadence, rhythm, arm swing, trunk sway and posture from 22 seconds of marching in place. Both legs and both arms are analysed to detect left-right asymmetry."
      instructions={[
        'Place the laptop on a table or surface at about waist height.',
        'Step back 2–3 metres so your head, hips and both feet are all visible in the camera.',
        'Make sure you have clear space around you to move safely.',
        'When recording starts, march in place — lift each knee to hip height.',
        'Let your arms swing naturally as you march; do not hold them still.',
        'Keep a steady pace throughout — the analysis needs consistent movement.',
      ]}
      error={recorder.error}
      status={recorder.status}
      loadingLabel="Loading Pose AI model and camera"
      onSkip={recorder.isRecording ? undefined : onSkip}
    >
      <CameraPanel
        recorder={recorder}
        prompt={prompt}
        subjectLabel="body"
        idleTitle="Camera off"
        idleHint={`${DURATION} seconds of marching in place. Stand back so your full body is in frame.`}
        doneTitle="Gait captured"
        doneStats={
          result
            ? [
                ['Cadence', result.features.cadenceStepsMin > 0 ? `${result.features.cadenceStepsMin} spm` : '—'],
                ['Steps', result.features.stepCount > 0 ? String(result.features.stepCount) : '—'],
                ['Symmetry', result.features.stepSymmetry !== undefined ? `${Math.round((1 - result.features.stepSymmetry) * 100)}%` : '—'],
                ['Tracked', `${Math.round(result.features.trackedRatio * 100)}%`],
              ]
            : []
        }
        mirrored={false}
        aspect="aspect-[3/4]"
        onStart={start}
        onRetake={retake}
      />
    </TestShell>
  );
}
