import { parseVideo } from "@/lib/video";

export function VideoView({ source }: { source: string }) {
  const video = parseVideo(source);
  if (!video) return <pre className="pending-block">{source}</pre>;
  if (video.kind === "file") {
    return (
      <figure className="video-card">
        {video.title && <figcaption>{video.title}</figcaption>}
        <video controls preload="metadata" src={video.src} title={video.title || "Video"} />
      </figure>
    );
  }
  return (
    <figure className="video-card">
      {video.title && <figcaption>{video.title}</figcaption>}
      <iframe
        title={video.title || "Embedded video"}
        src={video.src}
        sandbox="allow-scripts allow-same-origin allow-presentation"
        referrerPolicy="strict-origin"
        allow="fullscreen; picture-in-picture"
      />
    </figure>
  );
}
