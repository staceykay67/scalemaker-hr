"use client";

import { trackSiteEvent } from "@/lib/analytics";

export function DemoVideo({
  src,
  vttSrc,
}: {
  src: string;
  vttSrc: string;
}) {
  return (
    <video
      src={src}
      controls
      playsInline
      className="h-full w-full"
      preload="auto"
      onPlay={() => trackSiteEvent({ name: "demo_video_play" })}
      onEnded={() => trackSiteEvent({ name: "demo_video_complete" })}
    >
      <track kind="captions" src={vttSrc} srcLang="en" label="English" />
      Your browser does not support the video tag.
    </video>
  );
}