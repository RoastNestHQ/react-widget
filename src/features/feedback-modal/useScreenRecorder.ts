import { useCallback, useEffect, useRef, useState } from "react";

export const MAX_RECORDING_BYTES = 25 * 1024 * 1024;

const MIME_CANDIDATES = [
	"video/webm;codecs=vp9",
	"video/webm;codecs=vp8",
	"video/webm",
	// Safari only records MP4.
	"video/mp4",
];

export function canRecordScreen() {
	return (
		typeof window !== "undefined" &&
		typeof MediaRecorder !== "undefined" &&
		!!navigator.mediaDevices?.getDisplayMedia
	);
}

function pickMimeType() {
	return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported?.(type)) ?? "";
}

export interface RecordingResult {
	blob: Blob;
	mimeType: string;
	durationMs: number;
}

type RecorderStatus = "idle" | "requesting" | "recording";

/**
 * Screen recording via getDisplayMedia + MediaRecorder.
 *
 * Stops when the user presses stop, when they end sharing from the browser's
 * own "Stop sharing" bar, or at `maxDurationSec`. Bitrate is capped so a
 * two-minute recording stays well under the 25 MB upload limit.
 */
export function useScreenRecorder({ maxDurationSec, audio }: { maxDurationSec: number; audio: boolean }) {
	const [status, setStatus] = useState<RecorderStatus>("idle");
	const [elapsedMs, setElapsedMs] = useState(0);

	const recorderRef = useRef<MediaRecorder | null>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const startedAtRef = useRef(0);
	const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

	const cleanup = useCallback(() => {
		if (timerRef.current) clearInterval(timerRef.current);
		timerRef.current = null;
		streamRef.current?.getTracks().forEach((track) => track.stop());
		streamRef.current = null;
		recorderRef.current = null;
	}, []);

	useEffect(() => cleanup, [cleanup]);

	const stop = useCallback(() => {
		const recorder = recorderRef.current;
		if (recorder && recorder.state !== "inactive") recorder.stop();
	}, []);

	/** Resolves when recording ends; rejects if permission is denied or recording fails. */
	const start = useCallback(async (): Promise<RecordingResult> => {
		setStatus("requesting");
		setElapsedMs(0);

		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getDisplayMedia({
				video: { frameRate: 15 },
				audio,
				// Chromium hints: offer "this tab" first, and allow it at all.
				...({ preferCurrentTab: true, selfBrowserSurface: "include" } as object),
			} as DisplayMediaStreamOptions);
		} catch (error) {
			setStatus("idle");
			throw error;
		}

		streamRef.current = stream;
		const mimeType = pickMimeType();
		let recorder: MediaRecorder;
		try {
			recorder = new MediaRecorder(stream, {
				...(mimeType && { mimeType }),
				videoBitsPerSecond: 1_200_000,
			});
		} catch (error) {
			cleanup(); // or the screen would stay shared
			setStatus("idle");
			throw error;
		}
		recorderRef.current = recorder;

		const chunks: Blob[] = [];

		return new Promise<RecordingResult>((resolve, reject) => {
			recorder.ondataavailable = (event) => {
				if (event.data.size > 0) chunks.push(event.data);
			};
			recorder.onerror = () => {
				cleanup();
				setStatus("idle");
				reject(new Error("Recording failed"));
			};
			recorder.onstop = () => {
				const durationMs = Date.now() - startedAtRef.current;
				const type = (recorder.mimeType || mimeType || "video/webm").split(";")[0];
				cleanup();
				setStatus("idle");
				resolve({ blob: new Blob(chunks, { type }), mimeType: type, durationMs });
			};

			// The browser's own "Stop sharing" button ends the track, not the recorder.
			stream.getVideoTracks()[0]?.addEventListener("ended", () => stop());

			startedAtRef.current = Date.now();
			recorder.start(1000);
			setStatus("recording");

			timerRef.current = setInterval(() => {
				const elapsed = Date.now() - startedAtRef.current;
				setElapsedMs(elapsed);
				if (elapsed >= maxDurationSec * 1000) stop();
			}, 250);
		});
	}, [audio, maxDurationSec, cleanup, stop]);

	return { status, elapsedMs, start, stop };
}
