import { useEffect, useRef, useState, useCallback } from 'react';
import api from '../../api/axios.js';
import { Card } from '../../components/ui.jsx';
import { countFaces, detect, loadModels, verifyLiveness } from '../../face/faceEngine.js';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getKioskErrorMessage = (error) => {
  if (!navigator.mediaDevices?.getUserMedia) {
    return window.isSecureContext === false
      ? 'Camera access requires HTTPS or localhost. If opening from another device, use HTTPS.'
      : 'Camera API is not supported in this browser.';
  }
  if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
    return 'Camera privacy permission denied. Allow camera access in your browser site permissions and click Retry.';
  }
  if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
    return 'Camera is in use by another browser tab or app. Close other tabs using the camera and click Retry.';
  }
  if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
    return 'No camera detected on this station. Please connect a webcam.';
  }
  return error.message || 'Could not start the attendance camera.';
};

export default function AttendanceKiosk() {
  const videoRef = useRef(null);
  const modeRef = useRef('checkin');
  const streamRef = useRef(null);
  const activeRef = useRef(true);
  const isPausedRef = useRef(false);

  const [mode, setMode] = useState('checkin');
  const [state, setState] = useState('loading'); // 'loading'|'scanning'|'verifying'|'spoof_rejected'|'processing'|'success'|'error'|'paused'
  const [message, setMessage] = useState('Loading face recognition models…');
  const [lastResult, setLastResult] = useState(null);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try { track.stop(); } catch {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const waitUntilFaceLeaves = useCallback(async () => {
    setMessage('Please step away from the camera before the next employee.');
    let clearSince = 0;
    while (activeRef.current && !isPausedRef.current) {
      await pause(300);
      if (!videoRef.current || videoRef.current.readyState < 2) continue;
      const faceCount = await countFaces(videoRef.current);
      if (faceCount === 0) {
        if (!clearSince) clearSince = Date.now();
        if (Date.now() - clearSince >= 900) return;
      } else {
        clearSince = 0;
      }
    }
  }, []);

  const runScanningLoop = useCallback(async () => {
    while (activeRef.current && !isPausedRef.current) {
      await pause(150);
      const video = videoRef.current;
      if (!video || video.readyState < 2) continue;

      const faceCount = await countFaces(video);
      if (faceCount === 0) {
        setState('scanning');
        setMessage('Camera ready. Step up and look into the camera guide.');
        continue;
      }
      if (faceCount > 1) {
        setState('scanning');
        setMessage('Please have only one employee in view at a time.');
        continue;
      }

      const initialFrame = await detect(video);
      if (!initialFrame) continue;

      setState('verifying');
      setMessage('Face detected. Verifying live person…');

      let livenessResult = null;
      const abortController = { aborted: false };

      try {
        livenessResult = await verifyLiveness(video, {
          timeoutMs: 4000,
          onStatus: (s) => setMessage(s.message),
          signal: abortController,
        });
      } catch (err) {
        livenessResult = { pass: false, reason: err.message };
      }

      if (!activeRef.current || isPausedRef.current) break;

      // ANTI-SPOOFING ENFORCEMENT:
      // If static photo detected, reject attendance and alert admin
      if (!livenessResult || !livenessResult.pass) {
        setState('spoof_rejected');
        const rejectMsg = livenessResult?.reason || 'Static photo detected. Real live person required.';
        setMessage(`⚠️ Rejected: ${rejectMsg}`);

        // Send real-time security alert to Admin
        try {
          await api.post('/security/alert', {
            type: 'spoofing_attempt',
            title: 'Attendance Kiosk Spoofing Attempt',
            message: `Cheating/spoofing blocked: ${rejectMsg}`,
            severity: 'high',
            source: 'Attendance Kiosk',
            meta: {
              action: modeRef.current,
              timestamp: new Date().toISOString(),
            },
          });
        } catch {}

        if (typeof BroadcastChannel !== 'undefined') {
          try {
            const channel = new BroadcastChannel('fat_security_alerts');
            channel.postMessage({
              type: 'NEW_SECURITY_ALERT',
              title: 'Attendance Kiosk Spoofing Blocked',
              message: rejectMsg,
            });
            channel.close();
          } catch {}
        }

        await pause(2500);
        await waitUntilFaceLeaves();
        continue;
      }

      // LIVENESS CONFIRMED: Real live person verified
      const selectedMode = modeRef.current;
      setState('processing');
      setMessage('Live person confirmed ✓ Recording attendance…');

      try {
        const response = await api.post(`/attendance-kiosk/${selectedMode}`, {
          embedding: livenessResult.frame.descriptor,
        });
        const employee = response.data.employee;
        setLastResult({
          success: true,
          employee,
          mode: selectedMode,
          at: new Date(),
          message: `${selectedMode === 'checkin' ? 'Check-in' : 'Check-out'} recorded successfully.`,
        });
        setState('success');
        setMessage(`Done — ${employee.name} (${employee.code}) ${selectedMode === 'checkin' ? 'checked in' : 'checked out'} successfully.`);
      } catch (error) {
        const failureMessage = error.response?.data?.message || 'Could not record attendance. Please try again.';
        setLastResult({
          success: false,
          mode: selectedMode,
          at: new Date(),
          message: failureMessage,
        });
        setState('error');
        setMessage(`Failed — ${failureMessage}`);
      }

      await waitUntilFaceLeaves();
      if (activeRef.current && !isPausedRef.current) {
        setState('scanning');
        setMessage('Camera ready. Step up and look into the camera guide.');
      }
    }
  }, [waitUntilFaceLeaves]);

  const initCamera = useCallback(async () => {
    stopCameraStream();
    activeRef.current = true;
    setIsPaused(false);
    setState('loading');
    setMessage('Initializing camera & face models…');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(getKioskErrorMessage(new Error('no_media_devices')));
      }
      await loadModels();
      if (!activeRef.current) return;

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
      } catch (err) {
        if (err.name === 'OverconstrainedError' || err.name === 'ConstraintNotSatisfiedError') {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw err;
        }
      }

      if (!activeRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {}
      }

      setState('scanning');
      setMessage('Camera ready. Step up and look into the camera guide.');
      runScanningLoop().catch((scanErr) => {
        if (activeRef.current && !isPausedRef.current) {
          setState('error');
          setMessage(scanErr.message || 'Camera scanning stopped.');
        }
      });
    } catch (error) {
      if (activeRef.current) {
        setState('error');
        setMessage(getKioskErrorMessage(error));
      }
    }
  }, [stopCameraStream, runScanningLoop]);

  const togglePause = useCallback(() => {
    if (isPaused) {
      initCamera();
    } else {
      setIsPaused(true);
      stopCameraStream();
      setState('paused');
      setMessage('Camera paused. Click Resume to re-enable attendance scanning.');
    }
  }, [isPaused, initCamera, stopCameraStream]);

  useEffect(() => {
    activeRef.current = true;
    initCamera();

    let permStatus = null;
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'camera' })
        .then((p) => {
          permStatus = p;
          permStatus.onchange = () => {
            if (activeRef.current && permStatus.state === 'granted' && state === 'error') {
              initCamera();
            }
          };
        })
        .catch(() => {});
    }

    return () => {
      activeRef.current = false;
      if (permStatus) permStatus.onchange = null;
      stopCameraStream();
    };
  }, []);

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Attendance Kiosk</h1>
          <p className="text-sm text-slate-500 mt-1">
            Face station with active anti-spoofing protection. Real live person required to record attendance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {state === 'error' && (
            <button type="button" onClick={initCamera} className="btn-primary text-xs">
              🔄 Retry Camera
            </button>
          )}
          {state !== 'loading' && state !== 'error' && (
            <button
              type="button"
              onClick={togglePause}
              className={`text-xs ${isPaused ? 'btn-primary' : 'btn-secondary'}`}
              title="Pause camera to allow other tabs or apps to use the webcam"
            >
              {isPaused ? '▶ Resume Camera' : '⏸ Pause Camera'}
            </button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] gap-5">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-semibold">Attendance action</h2>
              <p className="text-xs text-slate-500">Choose check-in or check-out mode.</p>
            </div>
            <div className="flex items-center gap-2">
              {[
                ['checkin', 'Check in'],
                ['checkout', 'Check out'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
                  disabled={state === 'processing'}
                  className={mode === value ? 'btn-primary' : 'btn-secondary'}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative bg-slate-950 rounded-xl overflow-hidden aspect-video flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`w-full h-full object-cover -scale-x-100 ${state === 'paused' || state === 'error' ? 'hidden' : ''}`}
            />

            {(state === 'scanning' || state === 'verifying' || state === 'spoof_rejected') && (
              <div className="absolute inset-0 pointer-events-none grid place-items-center">
                <div className={`w-48 h-60 border-2 rounded-[45%] transition-all duration-300 ${
                  state === 'spoof_rejected'
                    ? 'border-red-500 bg-red-950/20 shadow-[0_0_20px_rgba(239,68,68,0.5)]'
                    : state === 'verifying'
                    ? 'border-amber-400 bg-amber-950/10 shadow-[0_0_20px_rgba(251,191,36,0.4)]'
                    : 'border-brand-500/80'
                }`} />
                {state === 'verifying' && (
                  <div className="absolute top-4 bg-amber-500 text-slate-950 font-bold text-xs px-3 py-1 rounded-full shadow-lg flex items-center gap-1.5">
                    <span>👁️</span>
                    <span>Verifying live person…</span>
                  </div>
                )}
                {state === 'spoof_rejected' && (
                  <div className="absolute top-4 bg-red-600 text-white font-bold text-xs px-3 py-1 rounded-full shadow-lg flex items-center gap-1.5 animate-bounce">
                    <span>⚠️</span>
                    <span>Static Photo Rejected</span>
                  </div>
                )}
              </div>
            )}

            {state === 'processing' && (
              <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs grid place-items-center text-white font-medium text-center p-4">
                <div>
                  <div className="text-2xl mb-1">✓</div>
                  <div>Live person confirmed</div>
                  <div className="text-xs text-slate-300 mt-1">Recording attendance…</div>
                </div>
              </div>
            )}

            {state === 'paused' && (
              <div className="text-center p-6 space-y-3">
                <div className="text-3xl">⏸️</div>
                <div className="text-white font-medium">Kiosk Camera Paused</div>
                <p className="text-slate-400 text-xs max-w-xs mx-auto">Webcam released so other browser tabs or applications can access the camera.</p>
                <button type="button" onClick={initCamera} className="btn-primary text-xs">
                  Resume Scanning
                </button>
              </div>
            )}

            {state === 'error' && (
              <div className="text-center p-6 space-y-3 max-w-sm">
                <div className="text-3xl">⚠️</div>
                <div className="text-white font-medium">Camera Issue</div>
                <p className="text-red-200 text-xs">{message}</p>
                <button type="button" onClick={initCamera} className="btn-secondary text-xs">
                  🔄 Retry Camera Access
                </button>
              </div>
            )}
          </div>

          <div className={`mt-4 rounded-lg px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            state === 'spoof_rejected'
              ? 'bg-red-50 text-red-700 border border-red-200'
              : state === 'error'
              ? 'bg-red-50 text-red-700'
              : state === 'success'
              ? 'bg-brand-50 text-brand-700'
              : state === 'verifying'
              ? 'bg-amber-50 text-amber-900 border border-amber-200'
              : state === 'paused'
              ? 'bg-amber-50 text-amber-800'
              : 'bg-slate-50 text-slate-700'
          }`}>
            <div>
              <span className="font-semibold">{mode === 'checkin' ? 'Check-in mode' : 'Check-out mode'}:</span> {message}
            </div>
            {state === 'error' && (
              <button type="button" onClick={initCamera} className="text-xs font-semibold underline shrink-0">
                Retry
              </button>
            )}
          </div>

          <div className="mt-3 flex items-center gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600">
            <span className="text-sm">🛡️</span>
            <span className="font-medium text-slate-700">Anti-Spoofing Protected:</span>
            <span>Static photos, paper prints, and phone screen pictures are actively rejected.</span>
          </div>
        </Card>

        <Card>
          <h2 className="font-semibold">Station Instructions</h2>
          <ol className="mt-4 space-y-3 text-sm text-slate-600 list-decimal pl-5">
            <li>Select <strong>Check in</strong> or <strong>Check out</strong>.</li>
            <li>Stand centered in front of the camera inside the oval.</li>
            <li>Look naturally at the camera — live verification confirms in ~1 second.</li>
            <li>Static photos or phone screens holding a picture will be <strong>automatically rejected</strong>.</li>
            <li>Step away once you see the green confirmation message.</li>
          </ol>
          <div className="mt-6 border-t pt-4">
            <h3 className="text-sm font-semibold">Latest scan</h3>
            {lastResult ? (
              <div className={`mt-2 rounded-lg p-3 text-sm ${lastResult.success ? 'bg-brand-50 text-brand-700' : 'bg-red-50 text-red-700'}`}>
                <div className="font-bold">{lastResult.success ? 'Done' : 'Failed'}</div>
                {lastResult.employee && <div className="font-medium">{lastResult.employee.name} ({lastResult.employee.code})</div>}
                <div>{lastResult.message}</div>
                <div className="mt-1 text-xs opacity-75">{lastResult.at.toLocaleTimeString()}</div>
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No scans yet.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
