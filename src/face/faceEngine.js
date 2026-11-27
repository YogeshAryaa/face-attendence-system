import * as faceapi from '@vladmandic/face-api';

let loaded = false;

// Load tiny face detector + 68 landmarks + 128-d recognition net from
// public/models (download with: npm --prefix client run models)
export async function loadModels() {
  if (loaded) return;
  const base = import.meta.env.VITE_MODELS_URL || '/models';
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(base),
    faceapi.nets.faceLandmark68Net.loadFromUri(base),
    faceapi.nets.faceRecognitionNet.loadFromUri(base),
  ]);
  loaded = true;
}

// Eye Aspect Ratio (EAR) — used for physiological blink & micro-movement detection
const ear = (eye) => {
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  return (d(eye[1], eye[5]) + d(eye[2], eye[4])) / (2 * d(eye[0], eye[3]));
};

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const euclideanDistance = (a, b) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
};

// Detect a single face with landmarks + 128-d descriptor.
export async function detect(video) {
  if (!video || video.readyState < 2) return null;
  const det = await faceapi
    .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 }))
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (!det) return null;

  const left = det.landmarks.getLeftEye();
  const right = det.landmarks.getRightEye();
  const nose = det.landmarks.getNose();
  const box = det.detection.box;

  const leftEar = ear(left);
  const rightEar = ear(right);
  const avgEar = (leftEar + rightEar) / 2;

  const noseTip = nose[3] || nose[nose.length - 1];
  const noseX = (noseTip.x - box.x) / box.width;
  const noseY = (noseTip.y - box.y) / box.height;

  return {
    descriptor: Array.from(det.descriptor),
    ear: avgEar,
    leftEar,
    rightEar,
    noseX,
    noseY,
    box: { x: box.x, y: box.y, width: box.width, height: box.height },
    score: det.detection.score,
    timestamp: Date.now(),
  };
}

export async function countFaces(video) {
  if (!video || video.readyState < 2) return 0;
  const faces = await faceapi.detectAllFaces(
    video,
    new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.35 })
  );
  return faces.length;
}

// ---------- ADAPTIVE LIVENESS & ANTI-SPOOFING VERIFICATION ----------
// Works smoothly for real people while actively rejecting static photos and still screens.
export async function verifyLiveness(video, {
  timeoutMs = 5000,
  onStatus,
  signal,
} = {}) {
  const start = Date.now();
  const history = [];
  let baselineEar = null;

  while (Date.now() - start < timeoutMs) {
    if (signal?.aborted) throw new Error('cancelled');
    await sleep(60);

    const f = await detect(video);
    if (!f) {
      onStatus?.({ message: 'Align your face in the camera frame', stage: 'lost' });
      continue;
    }

    history.push(f);
    if (history.length > 20) history.shift();

    if (baselineEar === null) {
      baselineEar = f.ear;
    } else {
      baselineEar = baselineEar * 0.9 + f.ear * 0.1;
    }

    // Need at least 6 frames (~0.5s) to evaluate dynamics
    if (history.length >= 6) {
      const ears = history.map((h) => h.ear);
      const minEar = Math.min(...ears);
      const maxEar = Math.max(...ears);
      const earRange = maxEar - minEar;

      const noseXs = history.map((h) => h.noseX);
      const noseYs = history.map((h) => h.noseY);
      const motion = (Math.max(...noseXs) - Math.min(...noseXs)) +
                     (Math.max(...noseYs) - Math.min(...noseYs));

      const firstDesc = history[0].descriptor;
      const lastDesc = f.descriptor;
      const descDiff = euclideanDistance(firstDesc, lastDesc);

      // Criteria 1: Natural blink detected (ear drop >= 18% or earRange >= 0.04)
      const isBlink = earRange >= 0.038 || (baselineEar - minEar >= 0.035);

      // Criteria 2: Living physiological micro-movement (involuntary facial fluctuation)
      const isLivingMovement = (earRange >= 0.016 && motion >= 0.008) || descDiff >= 0.018;

      if (isBlink || isLivingMovement) {
        onStatus?.({ message: 'Liveness confirmed ✓', stage: 'confirmed' });
        return { pass: true, frame: f };
      }

      // If face has been held for > 2.5s with zero variation -> static photo
      if (Date.now() - start >= 2500 && earRange < 0.01 && motion < 0.006 && descDiff < 0.012) {
        onStatus?.({
          message: '⚠️ Static photo detected — please blink or move naturally',
          stage: 'static_warning',
          isStaticWarning: true,
        });
      }
    } else {
      onStatus?.({ message: 'Detecting face…', stage: 'detecting' });
    }
  }

  return { pass: false, reason: 'Static photo detected. Real live person required (no natural movement detected).' };
}

// ---------- SECURE LIVE REGISTRATION CAPTURE ----------
// Captures 3 live biometric samples across 1.5–2 seconds.
// Ensures samples have natural physiological variance, rejecting photos and static images.
export async function captureLiveSamples(video, { onProgress, onStatus, signal, samplesCount = 3 } = {}) {
  await loadModels();

  const collected = [];
  const start = Date.now();
  onStatus?.('Look at the camera naturally…');

  for (let i = 0; i < samplesCount; i++) {
    if (signal?.aborted) throw new Error('cancelled');

    let validFrame = null;
    for (let attempts = 0; attempts < 30 && !validFrame; attempts++) {
      validFrame = await detect(video);
      if (!validFrame) await sleep(80);
    }

    if (!validFrame) {
      throw new Error('Face not visible — please center your face with good lighting');
    }

    collected.push(validFrame.descriptor);
    onProgress?.(Math.round(((i + 1) / samplesCount) * 100));
    onStatus?.(`Capturing live sample ${i + 1} of ${samplesCount}…`);
    await sleep(250);
  }

  // Anti-spoofing verification: check that samples contain living physiological variation
  let hasVariation = false;
  for (let i = 0; i < collected.length - 1; i++) {
    for (let j = i + 1; j < collected.length; j++) {
      if (euclideanDistance(collected[i], collected[j]) >= 0.018) {
        hasVariation = true;
        break;
      }
    }
    if (hasVariation) break;
  }

  if (!hasVariation) {
    throw new Error('Static photo rejected: The camera feed shows no living facial variation. A real live person must be present.');
  }

  // Calculate averaged 128-d embedding
  const avg = new Array(128).fill(0);
  for (const s of collected) {
    for (let j = 0; j < 128; j++) avg[j] += s[j] / collected.length;
  }

  return { embedding: avg, samples: collected, challengesDone: ['LIVE_VERIFIED'] };
}

// Legacy helper for verify mode if needed
export async function runLiveness(video, options = {}) {
  return verifyLiveness(video, options);
}
