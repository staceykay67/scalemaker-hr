"use client";

import { useRef, useState } from "react";
import { trackSiteEvent } from "@/lib/analytics";

const VIDEO_SRC = "/videos/scalemaker-hris-overview-v4.mp4";
const CAPTIONS_SRC = "/videos/scalemaker-hris-overview-v4.vtt";
const POSTER_SRC = "/videos/scalemaker-hris-overview-v4-poster.jpg";

/**
 * Demo video player for /hris/demo.
 * Shows the poster image as a full-area play button until the viewer clicks it,
 * then starts playback and hands over to the browser's native controls.
 */
export function HrisDemoPlayer() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  function startPlayback() {
    const video = videoRef.current;
    setStarted(true);
    if (!video) return;
    video.controls = true;
    const attempt = video.play();
    if (attempt && typeof attempt.catch === "function") {
      attempt.catch(() => {
        // Playback was blocked by the browser; native controls stay visible.
      });
    }
    video.focus({ preventScroll: true });
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-secondary/40">
      <video
        ref={videoRef}
        src={VIDEO_SRC}
        poster={POSTER_SRC}
        controls={started}
        playsInline
        preload="metadata"
        className="h-full w-full bg-black"
        onPlay={() => {
          setStarted(true);
          trackSiteEvent({ name: "demo_video_play" });
        }}
        onEnded={() => trackSiteEvent({ name: "demo_video_complete" })}
      >
        <track
          kind="captions"
          src={CAPTIONS_SRC}
          srcLang="en"
          label="English"
        />
        Your browser does not support the video tag.
      </video>
      {!started ? (
        <button
          type="button"
          onClick={startPlayback}
          aria-label="Play the Scalemaker HRis demonstration video"
          className="absolute inset-0 z-10 block h-full w-full cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-white"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={POSTER_SRC}
            alt=""
            width={1920}
            height={1080}
            fetchPriority="high"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </button>
      ) : null}
    </div>
  );
}
