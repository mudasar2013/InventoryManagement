"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Box = { x: number; y: number; width: number; height: number };

type BarcodeHit = {
  rawValue?: string;
  boundingBox?: { x: number; y: number; width: number; height: number };
};

type Detector = {
  detect: (source: CanvasImageSource) => Promise<BarcodeHit[]>;
};

const DETECTOR_FORMATS = [
  "qr_code",
  "code_128",
  "code_39",
  "code_93",
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "codabar",
  "itf",
  "data_matrix",
  "pdf417",
  "aztec",
];

function createDetector(): Detector | null {
  const ctor = (
    window as unknown as {
      BarcodeDetector?: new (options?: { formats?: string[] }) => Detector;
    }
  ).BarcodeDetector;
  if (!ctor) return null;
  try {
    return new ctor({ formats: DETECTOR_FORMATS });
  } catch {
    try {
      return new ctor({ formats: ["qr_code", "code_128", "ean_13", "upc_a", "code_39"] });
    } catch {
      return null;
    }
  }
}

async function openRearCamera(): Promise<MediaStream> {
  const video = { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video });
  } catch {
    return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
  }
}

function displayToVideo(video: HTMLVideoElement, x: number, y: number) {
  const scale = Math.max(video.clientWidth / video.videoWidth, video.clientHeight / video.videoHeight);
  const offsetX = (video.clientWidth - video.videoWidth * scale) / 2;
  const offsetY = (video.clientHeight - video.videoHeight * scale) / 2;
  return { x: (x - offsetX) / scale, y: (y - offsetY) / scale };
}

function videoToDisplay(video: HTMLVideoElement, box: Box): Box {
  const scale = Math.max(video.clientWidth / video.videoWidth, video.clientHeight / video.videoHeight);
  const offsetX = (video.clientWidth - video.videoWidth * scale) / 2;
  const offsetY = (video.clientHeight - video.videoHeight * scale) / 2;
  return {
    x: box.x * scale + offsetX,
    y: box.y * scale + offsetY,
    width: box.width * scale,
    height: box.height * scale,
  };
}

function cropForFrame(video: HTMLVideoElement, frame: HTMLElement): Box {
  const videoRect = video.getBoundingClientRect();
  const frameRect = frame.getBoundingClientRect();
  const pad = 0.08;
  const left = frameRect.left - videoRect.left - frameRect.width * pad;
  const top = frameRect.top - videoRect.top - frameRect.height * pad;
  const right = left + frameRect.width * (1 + pad * 2);
  const bottom = top + frameRect.height * (1 + pad * 2);
  const origin = displayToVideo(video, left, top);
  const far = displayToVideo(video, right, bottom);
  const x = Math.max(0, Math.floor(origin.x));
  const y = Math.max(0, Math.floor(origin.y));
  const width = Math.max(1, Math.min(video.videoWidth - x, Math.ceil(far.x - origin.x)));
  const height = Math.max(1, Math.min(video.videoHeight - y, Math.ceil(far.y - origin.y)));
  return { x, y, width, height };
}

function boxFromPoints(
  points: Array<{ x: number; y: number }>,
  fallbackWidth: number,
  fallbackHeight: number,
): Box {
  if (points.length === 0) {
    return { x: 0, y: 0, width: fallbackWidth, height: fallbackHeight };
  }
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(24, maxX - minX);
  const spanY = Math.max(spanX * 0.35, maxY - minY);
  const padX = spanX * 0.12;
  const padY = spanY * 0.2;
  return {
    x: minX - padX,
    y: (minY + maxY) / 2 - spanY / 2 - padY,
    width: spanX + padX * 2,
    height: spanY + padY * 2,
  };
}

function paintHighlight(canvas: HTMLCanvasElement, video: HTMLVideoElement, box: Box | null) {
  const width = video.clientWidth;
  const height = video.clientHeight;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, width, height);
  if (!box) return;
  const mapped = videoToDisplay(video, box);
  context.save();
  context.strokeStyle = "#22c55e";
  context.fillStyle = "rgba(34, 197, 94, 0.28)";
  context.lineWidth = 3;
  context.beginPath();
  context.roundRect(mapped.x, mapped.y, Math.max(mapped.width, 12), Math.max(mapped.height, 12), 8);
  context.fill();
  context.stroke();
  context.restore();
}

export function CodeScanner({
  onResult,
  onClose,
}: {
  onResult: (value: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const onResultRef = useRef(onResult);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    const videoNode = videoRef.current;
    const frameNode = frameRef.current;
    const overlayNode = overlayRef.current;
    if (!videoNode || !frameNode || !overlayNode) return;
    const video: HTMLVideoElement = videoNode;
    const frame: HTMLDivElement = frameNode;
    const overlay: HTMLCanvasElement = overlayNode;

    let cancelled = false;
    let closeTimer = 0;
    const sample = document.createElement("canvas");
    const sampleContext = sample.getContext("2d", { willReadFrequently: true });
    let stream: MediaStream | null = null;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser cannot open a live camera.");
        return;
      }
      try {
        stream = await openRearCamera();
      } catch {
        if (!cancelled) setError("Camera permission is required to scan.");
        return;
      }
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      await video.play();

      const detector = createDetector();
      const zxing = detector ? null : await import("@zxing/library");
      const reader = zxing ? new zxing.MultiFormatReader() : null;
      if (reader && zxing) {
        const hints = new Map();
        hints.set(zxing.DecodeHintType.POSSIBLE_FORMATS, [
          zxing.BarcodeFormat.QR_CODE,
          zxing.BarcodeFormat.CODE_128,
          zxing.BarcodeFormat.CODE_39,
          zxing.BarcodeFormat.CODE_93,
          zxing.BarcodeFormat.EAN_13,
          zxing.BarcodeFormat.EAN_8,
          zxing.BarcodeFormat.UPC_A,
          zxing.BarcodeFormat.UPC_E,
          zxing.BarcodeFormat.CODABAR,
          zxing.BarcodeFormat.ITF,
          zxing.BarcodeFormat.DATA_MATRIX,
          zxing.BarcodeFormat.PDF_417,
          zxing.BarcodeFormat.AZTEC,
        ]);
        hints.set(zxing.DecodeHintType.TRY_HARDER, true);
        reader.setHints(hints);
      }

      let lastText = "";

      const finish = (text: string) => {
        closeTimer = window.setTimeout(() => {
          if (!cancelled) onResultRef.current(text);
        }, 220);
      };

      while (!cancelled) {
        if (video.readyState >= 2 && sampleContext && video.videoWidth > 0) {
          const crop = cropForFrame(video, frame);
          const destWidth = Math.min(640, crop.width);
          const destHeight = Math.max(1, Math.round((crop.height / crop.width) * destWidth));
          sample.width = destWidth;
          sample.height = destHeight;
          sampleContext.drawImage(
            video,
            crop.x,
            crop.y,
            crop.width,
            crop.height,
            0,
            0,
            destWidth,
            destHeight,
          );

          let text = "";
          let localBox: Box | null = null;

          if (detector) {
            try {
              const hits = await detector.detect(sample);
              const hit = hits.find((item) => item.rawValue?.trim());
              const value = hit?.rawValue?.trim() ?? "";
              if (value && hit?.boundingBox) {
                text = value;
                localBox = {
                  x: hit.boundingBox.x,
                  y: hit.boundingBox.y,
                  width: hit.boundingBox.width,
                  height: hit.boundingBox.height,
                };
              }
            } catch {
              // Fall through to ZXing on the next frame if the native detector fails.
            }
          }

          if (!text && reader && zxing) {
            try {
              const image = sampleContext.getImageData(0, 0, destWidth, destHeight);
              const luminances = new Uint8ClampedArray(destWidth * destHeight);
              for (let index = 0, pixel = 0; index < image.data.length; index += 4, pixel += 1) {
                luminances[pixel] =
                  (image.data[index] * 0.299 +
                    image.data[index + 1] * 0.587 +
                    image.data[index + 2] * 0.114) |
                  0;
              }
              const source = new zxing.RGBLuminanceSource(luminances, destWidth, destHeight);
              const bitmap = new zxing.BinaryBitmap(new zxing.HybridBinarizer(source));
              const result = reader.decodeWithState(bitmap);
              text = result.getText().trim();
              const points = (result.getResultPoints() ?? []).map((point) => ({
                x: point.getX(),
                y: point.getY(),
              }));
              localBox = boxFromPoints(points, destWidth, destHeight);
            } catch {
              text = "";
              localBox = null;
            } finally {
              reader.reset();
            }
          }

          if (cancelled) return;

          if (text && localBox) {
            const scaleX = crop.width / destWidth;
            const scaleY = crop.height / destHeight;
            const videoBox = {
              x: crop.x + localBox.x * scaleX,
              y: crop.y + localBox.y * scaleY,
              width: localBox.width * scaleX,
              height: localBox.height * scaleY,
            };
            paintHighlight(overlay, video, videoBox);
            if (text === lastText) {
              finish(text);
              return;
            }
            lastText = text;
          } else {
            lastText = "";
            paintHighlight(overlay, video, null);
          }
        }

        await new Promise((resolve) => window.setTimeout(resolve, 90));
      }
    }

    void start();

    return () => {
      cancelled = true;
      window.clearTimeout(closeTimer);
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    };
  }, []);

  return (
    <div className="no-print fixed inset-0 z-50 bg-black" role="dialog" aria-modal="true" aria-labelledby="scan-title">
      <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" autoPlay muted playsInline />
      <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <div
        ref={frameRef}
        className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-[min(78%,20rem)] -translate-x-1/2 -translate-y-1/2 rounded-3xl border-[3px] border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
      />
      <div className="absolute inset-x-0 top-0 z-10 flex items-center px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] text-white">
        <button
          type="button"
          onClick={onClose}
          className="flex size-10 items-center justify-center rounded-full bg-black/40"
          aria-label="Close"
        >
          <X className="size-6" />
        </button>
        <h2 id="scan-title" className="flex-1 text-center text-lg font-semibold">
          Scan
        </h2>
        <span className="size-10" aria-hidden />
      </div>
      {error ? (
        <p className="absolute inset-x-6 bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-10 text-center text-sm leading-5 text-white">
          {error}
        </p>
      ) : null}
    </div>
  );
}
