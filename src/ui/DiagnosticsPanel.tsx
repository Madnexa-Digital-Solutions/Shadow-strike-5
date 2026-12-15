import { TrackingDiagnostics } from '../game/types';

interface DiagnosticsPanelProps {
  diagnostics: TrackingDiagnostics;
}

export function DiagnosticsPanel({ diagnostics }: DiagnosticsPanelProps) {
  const statusColor =
    diagnostics.trackingStatus === 'Tracking'
      ? 'text-emerald-300'
      : diagnostics.trackingStatus === 'Low Visibility' || diagnostics.trackingStatus === 'Reconnecting'
        ? 'text-amber-300'
        : 'text-slate-400';

  return (
    <div className="pointer-events-none fixed left-5 top-28 z-20 w-60 rounded-lg border border-white/15 bg-[#0b1020]/90 px-3.5 py-2.5 text-[11px] text-slate-300 shadow-lg md:left-8">
      <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
        <span className="font-semibold tracking-wider text-slate-100">TRACKING DIAGNOSTICS</span>
        <span className={`font-medium ${statusColor}`}>{diagnostics.trackingStatus}</span>
      </div>

      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 font-mono-tabular">
        <div className="flex justify-between">
          <dt className="text-slate-400">Render</dt>
          <dd className="text-slate-100">{diagnostics.renderFps} fps</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-400">Webcam</dt>
          <dd className="text-slate-100">{diagnostics.webcamFps} fps</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-400">Pose</dt>
          <dd className="text-amber-300">{diagnostics.poseFps} fps</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-400">Hands</dt>
          <dd className="text-amber-300">{diagnostics.handFps} fps</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-400">Infer</dt>
          <dd className="text-slate-100">{diagnostics.avgInferenceMs.toFixed(1)} ms</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-400">Resp</dt>
          <dd className="text-sky-300">
            {diagnostics.responsivenessMs > 0 ? `~${diagnostics.responsivenessMs} ms` : '—'}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-400">Conf</dt>
          <dd className="text-slate-100">
            {Math.round(diagnostics.trackingConfidence * 100)}%
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-400">Engine</dt>
          <dd className="text-slate-200">{diagnostics.delegateMode}</dd>
        </div>
      </dl>

      <div className="mt-1.5 flex items-center justify-between border-t border-white/10 pt-1.5">
        <span className="text-slate-400">Gesture</span>
        <span className="font-semibold text-amber-300">{diagnostics.activeGesture}</span>
      </div>
    </div>
  );
}
