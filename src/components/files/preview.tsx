// The quick viewer: images with zoom, text, PDF, audio and video, without leaving the folder.
import { useEffect, useRef, useState, type PointerEvent } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Music2, Download, ArrowLeft, File, ZoomIn, ZoomOut } from "lucide-react";
import {
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { kindLabels } from "./catalog";
import { bytes, isTextFile, type Entry } from "./model";
import { blobFor } from "./storage";

export function Preview({
  entry,
  onClose,
  onDownload,
}: {
  entry: Entry | null;
  onClose: () => void;
  onDownload: (e: Entry) => void;
}) {
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(1);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const distance = useRef(0);
  useEffect(() => {
    setUrl("");
    setText("");
    setError("");
    setZoom(1);
    points.current.clear();
    if (!entry) return;
    let cancelled = false;
    let objectUrl = "";
    void blobFor(entry)
      .then(async (blob) => {
        if (isTextFile(entry)) {
          const data = await blob.text();
          if (!cancelled) setText(data);
        } else {
          objectUrl = URL.createObjectURL(blob);
          if (!cancelled) setUrl(objectUrl);
        }
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Não foi possível abrir o arquivo.");
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [entry]);
  function pinch(ev: PointerEvent) {
    if (!points.current.has(ev.pointerId)) return;
    points.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const [a, b] = Array.from(points.current.values());
    if (a && b) {
      const next = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance.current)
        setZoom((z) => Math.min(4, Math.max(0.5, (z * next) / distance.current)));
      distance.current = next;
    }
  }
  return (
    <Dialog
      open={!!entry}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content className="preview-dialog">
          <header>
            <button className="icon-button" aria-label="Fechar visualizador" onClick={onClose}>
              <ArrowLeft size={22} />
            </button>
            <div>
              <DialogTitle>{entry?.name}</DialogTitle>
              <DialogDescription>
                {entry ? `${kindLabels[entry.kind]} · ${bytes(entry.size)}` : ""}
              </DialogDescription>
            </div>
            {entry && (
              <button className="outline-button" onClick={() => onDownload(entry)}>
                <Download size={18} />
                <span>Baixar</span>
              </button>
            )}
          </header>
          <div className={`preview-body preview-${entry?.kind}`}>
            {error ? (
              <p role="alert">{error}</p>
            ) : entry?.kind === "image" && url ? (
              <div
                className="image-viewer"
                onPointerDown={(ev) => {
                  ev.currentTarget.setPointerCapture(ev.pointerId);
                  points.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
                }}
                onPointerMove={pinch}
                onPointerUp={(ev) => {
                  points.current.delete(ev.pointerId);
                  distance.current = 0;
                }}
                onPointerCancel={(ev) => {
                  points.current.delete(ev.pointerId);
                  distance.current = 0;
                }}
              >
                <img src={url} alt={entry.name} style={{ transform: `scale(${zoom})` }} />
              </div>
            ) : entry?.kind === "audio" && url ? (
              <div className="audio-viewer">
                <Music2 size={70} strokeWidth={1} />
                <h2>{entry.name}</h2>
                <audio
                  controls
                  src={url}
                  onError={() =>
                    setError("Este formato de áudio não é compatível com seu navegador.")
                  }
                />
              </div>
            ) : entry?.kind === "video" && url ? (
              <video
                controls
                src={url}
                onError={() =>
                  setError("Este formato de vídeo não é compatível com seu navegador.")
                }
              />
            ) : entry?.kind === "pdf" && url ? (
              <iframe src={url} title={`PDF ${entry.name}`} />
            ) : text ? (
              <pre>{text}</pre>
            ) : url ? (
              <div className="unsupported">
                <File size={60} strokeWidth={1} />
                <h2>Este formato precisa de outro aplicativo.</h2>
                <p>Baixe o arquivo para abrir no seu dispositivo.</p>
                <button className="primary-button" onClick={() => entry && onDownload(entry)}>
                  <Download size={18} />
                  Baixar arquivo
                </button>
              </div>
            ) : (
              <p>Preparando visualização…</p>
            )}
          </div>
          {entry?.kind === "image" && (
            <div className="zoom-controls">
              <button
                className="icon-button"
                aria-label="Diminuir zoom"
                onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
              >
                <ZoomOut size={20} />
              </button>
              <button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
              <button
                className="icon-button"
                aria-label="Aumentar zoom"
                onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
              >
                <ZoomIn size={20} />
              </button>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
