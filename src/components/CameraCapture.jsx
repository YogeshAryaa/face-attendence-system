import { useEffect, useRef, useState, useCallback } from 'react';
import { verifyLiveness, captureLiveSamples, loadModels } from '../face/faceEngine.js';

const getCameraErrorMessage = (e) => {
  if (!navigator.mediaDevices?.getUserMedia) {
    return window.isSecureContext === false
      ? 'Camera access requires HTTPS or localhost. If connecting from another device on your network, use an HTTPS tunnel or configure browser security flags.'
      : 'Camera API is not supported in this browser environment.';
  }
  if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
    return 'Camera privacy permission denied. Please allow camera access in your browser site permissions and click Retry.';
  }
  if (e.name === 'NotReadableError' || e.name === 'TrackStartError') {
    return 'Camera is in use by another tab or application. Please close other camera tabs/apps and click Retry.';
  }
  if (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError') {
    return 'No camera detected on this device. Please connect a webcam.';
  }
  if (e.name === 'OverconstrainedError') {
    return 'Requested camera settings are not supported by your hardware.';
  }
  return e.message || 'Could not start camera.';
};

export default function CameraCapture({ mode = 'verify', onCapture, onError }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const abortRef = useRef(false);
  const mountedRef = useRef(true);
  const [status, setStatus] = useState('initializing');
  const [message, setMessage] = useState('Starting camera…');
  const [progress, setProgress] = useState(0);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopStream();
    abortRef.current = false;
    setStatus('initializing');
    setMessage('Initializing camera & anti-spoofing engine…');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(getCameraErrorMessage(new Error('no_media_devices')));
      }

      await loadModels();
      if (!mountedRef.current) return;

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
      } catch (firstErr) {
        if (firstErr.name === 'OverconstrainedError' || firstErr.name === 'ConstraintNotSatisfiedError') {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw firstErr;
        }
      }

      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          // Autoplay policy fallback
        }
      }

      setStatus('ready');
      setMessage(
        mode === 'register'
          ? 'Face the camera naturally to begin capture'
          : 'Face the camera to begin liveness verification'
      );
    } catch (e) {
      if (!mountedRef.current) return;
      setStatus('error');
      const errText = getCameraErrorMessage(e);
      setMessage(errText);
      onError?.(e);
    }
  }, [mode, stopStream, onError]);

  useEffect(() => {
    mountedRef.current = true;
    startCamera();

    let permStatus = null;
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'camera' })
        .then((p) => {
          permStatus = p;
          permStatus.onchange = () => {
            if (mountedRef.current && permStatus.state === 'granted') {
              startCamera();
            }
          };
        })
        .catch(() => {});
    }

    return () => {
      mountedRef.current = false;
      abortRef.current = true;
      if (permStatus) permStatus.onchange = null;
      stopStream();
    };
  }, [startCamera, stopStream]);

  const begin = async () => {
    setStatus('running');
    try {
      let result;
      if (mode === 'register') {
        setMessage('Looking at camera — capturing live face samples…');
        result = await captureLiveSamples(videoRef.current, {
          onProgress: (p) => setProgress(p),
          onStatus: (msg) => setMessage(msg),
          signal: {
            get aborted() {
              return abortRef.current;
            },
          },
        });
      } else {
        const liveRes = await verifyLiveness(videoRef.current, {
          onStatus: (s) => setMessage(s.message),
          signal: {
            get aborted() {
              return abortRef.current;
            },
          },
        });
        if (!liveRes.pass) throw new Error(liveRes.reason);
        result = { embedding: liveRes.frame.descriptor, challengesDone: ['LIVE_VERIFIED'] };
      }
      setStatus('done');
      setMessage('Face captured successfully ✓');
      stopStream();
      onCapture?.(result);
    } catch (e) {
      if (e.message === 'cancelled') return;
      setStatus('error');
      setMessage(e.message);
      onError?.(e);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="relative rounded-xl overflow-hidden bg-slate-900 w-full max-w-md aspect-[4/3] flex items-center justify-center">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover -scale-x-100 ${status === 'error' ? 'hidden' : ''}`}
        />

        {status === 'initializing' && (
          <div className="text-white text-xs px-4 py-2 bg-slate-950/80 rounded-lg flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            Initializing camera…
          </div>
        )}

        {status === 'error' && (
          <div className="p-4 text-center text-red-200 text-xs max-w-xs space-y-2">
            <div className="text-xl">⚠️</div>
            <div className="font-semibold text-white">Capture Failed</div>
            <p>{message}</p>
          </div>
        )}

        {status === 'running' && (
          <div className="absolute inset-x-0 bottom-0 bg-slate-900/90 backdrop-blur-sm text-white text-xs px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-brand-300">Live Face Verification</span>
              <span className="text-[10px] bg-brand-500/30 text-brand-200 px-2 py-0.5 rounded-full font-medium">
                Active
              </span>
            </div>
            <div className="text-xs text-slate-200 mt-1 font-medium">{message}</div>
          </div>
        )}
      </div>

      {status === 'running' && (
        <div className="w-full max-w-md h-2 bg-slate-200 rounded-full overflow-hidden">
          <div className="h-full bg-brand-600 transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      )}

      {status !== 'error' && (
        <p className="text-sm text-slate-600 text-center min-h-[1.25rem] px-2 font-medium">{message}</p>
      )}

      <div className="flex items-center gap-2">
        {status === 'ready' && (
          <button type="button" className="btn-primary" onClick={begin}>
            {mode === 'register' ? 'Start Face Capture' : 'Begin Liveness Check'}
          </button>
        )}
        {status === 'error' && (
          <button type="button" className="btn-secondary" onClick={startCamera}>
            🔄 Retry Camera
          </button>
        )}
      </div>

      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-1 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200">
        <span>🛡️</span>
        <span>Anti-Spoofing Active: Static photos and frozen screen images are rejected.</span>
      </div>
    </div>
  );
}
