import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';

export type RenderMode = 'separate' | 'combined';

export interface RenderOpts {
  mode: RenderMode;
  faceUrl?: string;
  gameUrl?: string;
  combinedUrl?: string;
  start: number;   // seconds
  end: number;     // seconds
  width: number;
  height: number;
  title: string;
  srt?: string;    // clip-relative SRT text
}

let ffmpegInstance: InstanceType<typeof FFmpeg> | null = null;
let loadPromise: Promise<void> | null = null;

const CORE_BASE = 'https://unpkg.com/@ffmpeg/core@0.12.2/dist/umd';

async function ensureLoaded(): Promise<InstanceType<typeof FFmpeg>> {
  if (ffmpegInstance) return ffmpegInstance;
  if (loadPromise) return loadPromise.then(() => ffmpegInstance!);

  loadPromise = (async () => {
    const ffmpeg = new FFmpeg();

    // Surface logs so the UI can report status via console.
    ffmpeg.on('log', ({ message }: { type: string; message: string }) => {
      // eslint-disable-next-line no-console
      console.log('[ffmpeg]', message);
    });

    await ffmpeg.load({
      coreURL: `${CORE_BASE}/ffmpeg-core.js`,
      wasmURL: `${CORE_BASE}/ffmpeg-core.wasm`,
      workerURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.worker.js`, 'application/javascript'),
    });

    ffmpegInstance = ffmpeg;
  })();

  return loadPromise.then(() => ffmpegInstance!);
}

async function writeInput(
  ffmpeg: InstanceType<typeof FFmpeg>,
  url: string,
  name: string,
) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${name}: ${res.statusText}`);
  const buf = await res.arrayBuffer();
  await ffmpeg.writeFile(name, new Uint8Array(buf));
}

function slugify(s: string) {
  return s
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'clip';
}

async function run(ffmpeg: InstanceType<typeof FFmpeg>, args: string[]) {
  const code = await ffmpeg.exec(args);
  if (code !== 0) throw new Error(`ffmpeg exited with code ${code}`);
}

export async function renderClip(opts: RenderOpts): Promise<Blob> {
  const ffmpeg = await ensureLoaded();
  const dur = opts.end - opts.start;

  if (opts.mode === 'separate') {
    if (!opts.faceUrl || !opts.gameUrl) throw new Error('Facecam and gameplay URLs are required.');
    await writeInput(ffmpeg, opts.faceUrl, 'face.mp4');
    await writeInput(ffmpeg, opts.gameUrl, 'game.mp4');
  } else {
    if (!opts.combinedUrl) throw new Error('Combined video URL is required.');
    await writeInput(ffmpeg, opts.combinedUrl, 'combined.mp4');
  }

  const half = Math.floor(opts.height / 2);
  const out = `${slugify(opts.title)}.mp4`;

  if (opts.mode === 'separate') {
    const filter = [
      `[0:v]trim=start=0:duration=${dur},setpts=PTS-STARTPTS,scale=${opts.width}:${half}:force_original_aspect_ratio=increase,crop=${opts.width}:${half},setsar=1[top]`,
      `[1:v]trim=start=0:duration=${dur},setpts=PTS-STARTPTS,scale=${opts.width}:${half}:force_original_aspect_ratio=increase,crop=${opts.width}:${half},setsar=1[bottom]`,
      `[top][bottom]vstack=inputs=2[v]`,
    ].join(';');

    await run(ffmpeg, [
      '-y', '-ss', String(opts.start), '-i', 'face.mp4',
      '-ss', String(opts.start), '-i', 'game.mp4',
      '-filter_complex', filter,
      '-map', '[v]', '-map', '0:a?', '-t', String(dur),
      '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
      'pre.mp4'
    ]);

    if (opts.srt?.trim()) {
      await ffmpeg.writeFile('sub.srt', new TextEncoder().encode(opts.srt.trim() + '\n'));
      const style =
        'FontName=Arial,FontSize=20,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=3,Shadow=1,Alignment=5,MarginV=0';
      await run(ffmpeg, [
        '-y', '-i', 'pre.mp4',
        '-vf', `subtitles='sub.srt':force_style='${style}'`,
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
        '-c:a', 'copy', '-movflags', '+faststart',
        out
      ]);
    } else {
      await run(ffmpeg, ['-y', '-i', 'pre.mp4', '-c', 'copy', out]);
    }
  } else {
    const vf = `scale=${opts.width}:${opts.height}:force_original_aspect_ratio=increase,crop=${opts.width}:${opts.height},setsar=1`;
    await run(ffmpeg, [
      '-y', '-ss', String(opts.start), '-i', 'combined.mp4', '-t', String(dur),
      '-vf', vf,
      '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
      out
    ]);
  }

  const data = await ffmpeg.readFile(out);
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(0);
  return new Blob([bytes as unknown as BlobPart], { type: 'video/mp4' });
}
