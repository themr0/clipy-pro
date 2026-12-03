'use client';

import { useCallback, useState } from 'react';
import {
  Upload,
  Play,
  Download,
  Clock,
  FileVideo,
  Smartphone,
  Edit,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Maximize,
  Minimize,
  Trash2,
  Film,
} from 'lucide-react';
import { renderClip } from '@/lib/ffmpeg';

type Mode = 'separate' | 'combined';
type Res = '1080' | '720';

type Moment = {
  start: string;
  end: string;
  title: string;
  srt: string;
};

const EMPTY_MOMENT: Moment = { start: '', end: '', title: '', srt: '' };

function parseSeconds(s: string): number {
  const p = s.trim().split(':');
  if (p.length === 1) return parseFloat(p[0]) || 0;
  if (p.length === 2) return parseInt(p[0], 10) * 60 + (parseFloat(p[1]) || 0);
  if (p.length === 3)
    return parseInt(p[0], 10) * 3600 + parseInt(p[1], 10) * 60 + (parseFloat(p[2]) || 0);
  throw new Error('Use seconds or HH:MM:SS.');
}

export default function Home() {
  const [mode, setMode] = useState<Mode>('separate');
  const [faceFile, setFaceFile] = useState<File | null>(null);
  const [gameFile, setGameFile] = useState<File | null>(null);
  const [combinedFile, setCombinedFile] = useState<File | null>(null);
  const [resolution, setResolution] = useState<Res>('1080');
  const [moments, setMoments] = useState<Moment[]>(Array.from({ length: 5 }, () => ({ ...EMPTY_MOMENT })));
  const [stage, setStage] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [results, setResults] = useState<Array<{ name: string; url: string; blob: Blob }>>([]);

  const W = resolution === '1080' ? 1080 : 720;
  const H = resolution === '1080' ? 1920 : 1280;

  const faceUrl = faceFile ? URL.createObjectURL(faceFile) : '';
  const gameUrl = gameFile ? URL.createObjectURL(gameFile) : '';
  const combinedUrl = combinedFile ? URL.createObjectURL(combinedFile) : '';

  const updateMoment = useCallback(
    (idx: number, field: keyof Moment, value: string) => {
      setMoments((prev) => {
        const next = [...prev];
        next[idx] = { ...next[idx], [field]: value };
        return next;
      });
    },
    []
  );

  const clearResult = useCallback((name: string) => {
    setResults((prev) => {
      const found = prev.find((r) => r.name === name);
      if (found) URL.revokeObjectURL(found.url);
      return prev.filter((r) => r.name !== name);
    });
  }, []);

  const clearAll = useCallback(() => {
    setFaceFile(null);
    setGameFile(null);
    setCombinedFile(null);
    setResults([]);
    setStage('idle');
    setErrorMsg('');
    setProgress(0);
    setStatus('');
    setMoments(Array.from({ length: 5 }, () => ({ ...EMPTY_MOMENT })));
  }, []);

  const canRender = () => {
    if (mode === 'separate') return Boolean(faceFile && gameFile);
    return Boolean(combinedFile);
  };

  const handleRender = async () => {
    setErrorMsg('');
    setStage('rendering');
    setProgress(0);
    setResults([]);

    if (!canRender()) {
      setErrorMsg(mode === 'separate' ? 'Dono files (facecam + gameplay) upload karein.' : 'Combined video upload karein.');
      setStage('error');
      return;
    }

    // Validate all 5 moments
    const parsed: Array<{ start: number; end: number; title: string; srt: string }> = [];
    for (let i = 0; i < 5; i++) {
      const m = moments[i];
      if (!m.title.trim()) {
        setErrorMsg(`Moment ${i + 1}: naam (filename) zaroori hai.`);
        setStage('error');
        return;
      }
      let s: number, e: number;
      try {
        s = parseSeconds(m.start);
        e = parseSeconds(m.end);
      } catch {
        setErrorMsg(`Moment ${i + 1}: galat time format.`);
        setStage('error');
        return;
      }
      const dur = e - s;
      if (dur < 20 || dur > 40) {
        setErrorMsg(`Moment ${i + 1}: duration 20–40 second ke beech honi chahiye (abhi ${Math.round(dur)}s).`);
        setStage('error');
        return;
      }
      parsed.push({ start: s, end: e, title: m.title.trim(), srt: m.srt });
    }

    const made: Array<{ name: string; url: string; blob: Blob }> = [];
    const errors: string[] = [];

    for (let i = 0; i < 5; i++) {
      const p = parsed[i];
      setStatus(`Clip ${i + 1}/5 render ho raha hai...`);
      try {
        const blob = await renderClip({
          mode,
          faceUrl,
          gameUrl,
          combinedUrl,
          start: p.start,
          end: p.end,
          width: W,
          height: H,
          title: p.title,
          srt: p.srt,
        });
        const url = URL.createObjectURL(blob);
        made.push({ name: `${p.title}.mp4`, url, blob });
        setProgress((i + 1) / 5);
      } catch (err: any) {
        errors.push(`Moment ${i + 1} (${p.title}): ${err.message || String(err)}`);
      }
    }

    setResults(made);
    if (errors.length) {
      setErrorMsg(errors.join('\n'));
      setStage(made.length === 5 ? 'done' : 'error');
    } else if (made.length === 5) {
      setStage('done');
      setStatus('Sab 5 clips render ho gaye!');
    } else {
      setStage('error');
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="border-b border-border px-6 py-4 flex items-center justify-between sticky top-0 z-20 bg-background/95 backdrop-blur">
        <div className="flex items-center gap-2">
          <Film className="h-6 w-6 text-primary" />
          <span className="font-bold text-lg tracking-tight">Clipy Pro</span>
        </div>
        <div className="text-sm text-muted-foreground">
          GTA 6 vertical clip studio • facecam top, gameplay bottom
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">Clipy Pro</h1>
          <p className="text-muted-foreground">
            Exactly 5 vertical clips (20–40s each), facecam top half + gameplay bottom half, bold Hinglish/English captions.
            Render runs in-browser — koi server chahiye nahi. Vercel par deploy kar sakta hai.
          </p>
        </div>

        {/* Step 1: Upload */}
        <section className="rounded-xl border border-border p-6 bg-card shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <FileVideo className="h-5 w-5 text-muted-foreground" />
            <h2 className="font-semibold">1. Footage upload karein</h2>
          </div>
          <div className="space-y-3">
            <label className="flex items-center gap-2 cursor-pointer text-sm font-medium select-none">
              <input
                type="radio"
                checked={mode === 'separate'}
                onChange={() => setMode('separate')}
                className="accent-primary"
              />
              Separate facecam + gameplay files (auto top/bottom layout)
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-sm font-medium select-none">
              <input
                type="radio"
                checked={mode === 'combined'}
                onChange={() => setMode('combined')}
                className="accent-primary"
              />
              One combined video (facecam already arranged together)
            </label>
          </div>

          {mode === 'separate' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <UploadCard
                label="Facecam video"
                accept={[...'mp4,mov,mkv,webm'.split(',')]}
                file={faceFile}
                onSet={setFaceFile}
                previewUrl={faceUrl}
              />
              <UploadCard
                label="GTA 6 gameplay video"
                accept={[...'mp4,mov,mkv,webm'.split(',')]}
                file={gameFile}
                onSet={setGameFile}
                previewUrl={gameUrl}
              />
            </div>
          ) : (
            <UploadCard
              label="Combined recording"
              accept={[...'mp4,mov,mkv,webm'.split(',')]}
              file={combinedFile}
              onSet={setCombinedFile}
              previewUrl={combinedUrl}
            />
          )}
          <p className="text-xs text-muted-foreground mt-2">
            Combined mode mein facecam aur gameplay pehle se arrange hone chahiye. Top/bottom layout ke liye separate tracks upload karein.
          </p>
        </section>

        {/* Step 2: Moments */}
        <section className="rounded-xl border border-border p-6 bg-card shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="h-5 w-5 text-muted-foreground" />
            <h2 className="font-semibold">2. Exactly 5 moments select karein</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Duration har ek moment ka 20–40 second hona chahiye. SRT optional hai (Hinglish/English).
          </p>
          <div className="space-y-3">
            {moments.map((m, i) => (
              <MomentCard
                key={i}
                index={i + 1}
                moment={m}
                onChange={(field, val) => updateMoment(i, field, val)}
              />
            ))}
          </div>
        </section>

        {/* Step 3: Output + Render */}
        <section className="rounded-xl border border-border p-6 bg-card shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Play className="h-5 w-5 text-muted-foreground" />
            <h2 className="font-semibold">3. Output settings aur render</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-sm font-medium mb-2 text-muted-foreground">Resolution</label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as Res)}
                className="w-full border border-input rounded-lg px-3 py-2 bg-background focus:ring-2 focus:ring-ring outline-none"
              >
                <option value="1080">1080 × 1920 (9:16)</option>
                <option value="720">720 × 1280 (9:16)</option>
              </select>
            </div>
            <div className="md:col-span-2 text-xs text-muted-foreground">
              Separate mode mein facecam top half, gameplay bottom half. Captions (agar diye hain) sabse last mein burn kiye jate hain, bold aur center mein.
            </div>
          </div>

          <div className="mt-6">
            <button
              onClick={handleRender}
              disabled={stage === 'rendering' || !canRender()}
              className={`w-full py-3 px-6 rounded-lg font-semibold transition ${
                stage === 'rendering' || !canRender()
                  ? 'bg-muted text-muted-foreground cursor-not-allowed'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90 shadow'
              }`}
            >
              {stage === 'rendering' ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Rendering...
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <Play className="h-4 w-4" />
                  Render exactly 5 clips
                </div>
              )}
            </button>
            {!canRender() && (
              <p className="text-xs text-muted-foreground mt-2">
                Pehle step 1 mein required video file upload karein.
              </p>
            )}
          </div>

          {stage === 'rendering' && (
            <div className="mt-4">
              <div className="flex justify-between text-sm mb-1">
                <span>{status}</span>
                <span>{Math.round(progress * 100)}%</span>
              </div>
              <div className="w-full bg-secondary rounded-full h-2">
                <div className="bg-primary h-2 rounded-full" style={{ width: `${progress * 100}%` }} />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 rounded-lg bg-destructive/10 border border-destructive/20 p-4">
              <AlertCircle className="h-4 w-4 text-destructive mr-2" />
              <p className="text-sm text-destructive">{errorMsg}</p>
            </div>
          )}
        </section>

        {/* Results */}
        {results.length > 0 && (
          <section className="rounded-xl border border-border p-6 bg-card shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <h2 className="font-semibold">Rendered clips — download karein</h2>
              </div>
              <button
                onClick={clearAll}
                className="text-xs text-muted-foreground hover:text-foreground underline"
              >
                Clear all / naya render
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {results.map((r) => (
                <div key={r.name} className="border rounded-lg p-3 flex items-center gap-3">
                  <div className="flex-shrink-0">
                    <video src={r.url} className="w-20 h-32 object-cover rounded border" controls />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{r.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {Math.round((r.blob.size / 1024 / 1024) * 100) / 100} MB
                    </div>
                  </div>
                  <a
                    href={r.url}
                    download={r.name}
                    className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                  >
                    <Download className="h-4 w-4" /> Download
                  </a>
                  <button
                    onClick={() => clearResult(r.name)}
                    className="text-xs text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3 mr-1" /> Remove
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Limitations note */}
        <details className="border border-border rounded-lg p-4 text-sm text-muted-foreground">
          <summary className="font-medium cursor-pointer">Current limitations</summary>
          <ul className="mt-2 list-disc list-inside space-y-1">
            <li>Yeh version approved timestamps render karta hai; khud se viral moments nahi pehchaanta. AGENT_BRIEF.md ke saath pehle moments decide kar lein.</li>
            <li>URL downloading nahi hai; source footage khud download karke upload karein (yt-dlp use karein jahan allowed ho).</li>
            <li>SRT captions clip-relative hone chahiye.</li>
            <li>FFmpeg.wasm browser mein chalta hai, isliye bade files ke liye RAM aur time lagega. Agar koi filter supported nahi hota, toh neeche diye gaye ffmpeg commands locally chala sakte hain.</li>
          </ul>
        </details>

        {/* Equivalent ffmpeg commands (for reference/local fallback) */}
        <details className="border border-border rounded-lg p-4 text-sm text-muted-foreground">
          <summary className="font-medium cursor-pointer">Equivalent ffmpeg commands (local fallback)</summary>
          <div className="mt-2 font-mono text-xs bg-secondary/50 p-3 rounded overflow-x-auto">
            {mode === 'separate'
              ? `ffmpeg -ss {start} -i facecam.mp4 -ss {start} -i gameplay.mp4 \\\n  -filter_complex "[0:v]trim=duration={dur},scale={W}:{H/2},crop={W}:{H/2}[top];[1:v]trim=duration={dur},scale={W}:{H/2},crop={W}:{H/2}[bottom];[top][bottom]vstack[v]" \\\n  -map "[v]" -map 0:a? -t {dur} -c:v libx264 -crf 20 -c:a aac output.mp4`
              : `ffmpeg -ss {start} -i combined.mp4 -t {dur} \\\n  -vf "scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}" \\\n  -c:v libx264 -crf 20 -c:a aac output.mp4`}
          </div>
        </details>
      </main>
    </div>
  );
}

function UploadCard({
  label,
  accept,
  file,
  onSet,
  previewUrl,
}: {
  label: string;
  accept: string[];
  file: File | null;
  onSet: (f: File | null) => void;
  previewUrl: string;
}) {
  return (
    <div className="border rounded-lg p-4 flex flex-col items-center gap-3 relative group">
      <FileVideo className="h-6 w-6 text-muted-foreground" />
      <label className="flex flex-col items-center gap-2 cursor-pointer w-full">
        <span className="text-sm font-medium">{label}</span>
        <input
          type="file"
          accept={accept.join(',')}
          className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded file:border file:cursor-pointer file:bg-secondary file:text-primary hover:file:bg-secondary/80"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            onSet(f);
          }}
        />
      </label>
      {file && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{file.name}</span>
          <span>({Math.round((file.size / 1024 / 1024) * 100) / 100} MB)</span>
          <button
            onClick={() => onSet(null)}
            className="text-destructive hover:text-destructive/90"
            title="Remove"
          >
            ✕
          </button>
        </div>
      )}
      {previewUrl && (
        <video src={previewUrl} className="w-full h-24 object-cover rounded border border-border" muted />
      )}
    </div>
  );
}

function MomentCard({
  index,
  moment,
  onChange,
}: {
  index: number;
  moment: Moment;
  onChange: (field: keyof Moment, value: string) => void;
}) {
  return (
    <div className="border rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="font-medium">Moment {index}</span>
        <span className="text-xs text-muted-foreground">20–40s</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Start time</label>
          <input
            type="text"
            value={moment.start}
            onChange={(e) => onChange('start', e.target.value)}
            placeholder="00:02:14"
            className="border border-input rounded px-2 py-1.5 text-sm focus:ring-1 focus:ring-ring outline-none"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">End time</label>
          <input
            type="text"
            value={moment.end}
            onChange={(e) => onChange('end', e.target.value)}
            placeholder="00:02:44"
            className="border border-input rounded px-2 py-1.5 text-sm focus:ring-1 focus:ring-ring outline-none"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">Filename</label>
          <input
            type="text"
            value={moment.title}
            onChange={(e) => onChange('title', e.target.value)}
            placeholder="police-chase"
            className="border border-input rounded px-2 py-1.5 text-sm focus:ring-1 focus:ring-ring outline-none"
          />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-muted-foreground">Optional SRT subtitles</label>
        <textarea
          value={moment.srt}
          onChange={(e) => onChange('srt', e.target.value)}
          rows={2}
          placeholder="1\n00:00:00,000 --> 00:00:02,000\nBHAI YE KYA HO GAYA?!"
          className="border border-input rounded px-2 py-1.5 text-sm focus:ring-1 focus:ring-ring outline-none"
        />
      </div>
    </div>
  );
}
