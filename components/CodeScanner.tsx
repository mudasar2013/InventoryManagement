"use client";

import { Camera, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

function scannerConfig(formats: typeof Html5QrcodeSupportedFormats) {
  return {
    verbose: false as const,
    useBarCodeDetectorIfSupported: true,
    formatsToSupport: [
      formats.QR_CODE,
      formats.AZTEC,
      formats.CODABAR,
      formats.CODE_39,
      formats.CODE_93,
      formats.CODE_128,
      formats.DATA_MATRIX,
      formats.ITF,
      formats.EAN_13,
      formats.EAN_8,
      formats.PDF_417,
      formats.UPC_A,
      formats.UPC_E,
    ],
  };
}

export function CodeScanner({
  title,
  onResult,
  onClose,
}: {
  title: string;
  onResult: (value: string) => void;
  onClose: () => void;
}) {
  const reactId = useId().replace(/:/g, "");
  const regionId = `code-scanner-${reactId}`;
  const fileRegionId = `code-scanner-file-${reactId}`;
  const onResultRef = useRef(onResult);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const finishedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(true);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      if (cancelled) return;
      const scanner = new Html5Qrcode(regionId, scannerConfig(Html5QrcodeSupportedFormats));
      scannerRef.current = scanner;
      try {
        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const edge = Math.max(160, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72));
              return { width: edge, height: edge };
            },
          },
          (decodedText) => {
            const value = decodedText.trim();
            if (!value || finishedRef.current) return;
            finishedRef.current = true;
            onResultRef.current(value);
          },
          () => {},
        );
        if (!cancelled) setStarting(false);
      } catch (err) {
        if (cancelled) return;
        setStarting(false);
        setError(
          err instanceof Error
            ? err.message
            : "Camera unavailable. Allow camera access, or upload a photo of the code.",
        );
      }
    }

    start();

    return () => {
      cancelled = true;
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (!scanner) return;
      const shutdown = scanner.isScanning ? scanner.stop() : Promise.resolve();
      shutdown
        .then(() => scanner.clear())
        .catch(() => {});
    };
  }, [regionId]);

  async function handleFile(file: File | undefined) {
    if (!file || finishedRef.current) return;
    setError(null);
    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      const fileScanner = new Html5Qrcode(fileRegionId, scannerConfig(Html5QrcodeSupportedFormats));
      const decoded = (await fileScanner.scanFile(file, false)).trim();
      fileScanner.clear();
      if (!decoded) {
        setError("No barcode or QR code found in that image.");
        return;
      }
      finishedRef.current = true;
      onResultRef.current(decoded);
    } catch {
      setError("No barcode or QR code found in that image.");
    }
  }

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-stone-900/50 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${regionId}-title`}
        className="w-full max-w-md rounded-2xl bg-[#DFF3F4] p-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={`${regionId}-title`} className="text-base font-semibold text-brand">
              {title}
            </h2>
            <p className="mt-1 text-xs leading-5 text-stone-600">
              Point the camera at a barcode, QR code, or part-number code.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-stone-500 hover:bg-white"
            aria-label="Close scanner"
          >
            <X className="size-4" />
          </button>
        </div>

        <div id={regionId} className="mt-4 min-h-52 overflow-hidden rounded-xl bg-black" />
        <div id={fileRegionId} className="hidden" />

        {starting && !error ? (
          <p className="mt-3 text-sm text-stone-600">Starting camera…</p>
        ) : null}
        {error ? <p className="mt-3 text-sm leading-5 text-rose-800">{error}</p> : null}

        <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-action px-3 py-2.5 text-sm font-semibold text-white hover:bg-action-hover">
          <Camera className="size-4" />
          Upload a photo
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void handleFile(file);
            }}
          />
        </label>
      </div>
    </div>
  );
}
