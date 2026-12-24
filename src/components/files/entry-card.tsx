// One folder or file, as a card in the grid or a row in the list.
import { Folder, Star, MoreHorizontal, CheckSquare } from "lucide-react";
import { useFiles } from "./context";
import { formatDate, kindIcons } from "./catalog";
import { demoImage } from "./demo";
import { bytes, type Entry } from "./model";

export function EntryCard({ entry: e }: { entry: Entry }) {
  const { enter, entries, gestures, openSheet, selected, toggleSelected } = useFiles();
  const Icon = kindIcons[e.kind];
  const checked = selected.includes(e.id);
  const count = entries.filter((x) => x.parent === e.id && !x.trashed).length;
  return (
    <article
      className={`entry ${e.kind === "folder" ? "folder-entry" : "file-entry"} ${checked ? "selected" : ""}`}
      data-testid={`entry-${e.id}`}
    >
      <button
        className="entry-open"
        aria-label={`Abrir ${e.name}`}
        onClick={() => enter(e)}
        onPointerDown={(ev) => gestures.pointerDown(ev, e)}
        onPointerMove={gestures.pointerMove}
        onPointerUp={(ev) => gestures.pointerUp(ev, e)}
        onPointerCancel={gestures.cancel}
        onContextMenu={(ev) => {
          ev.preventDefault();
          gestures.cancel();
          openSheet("menu", [e.id]);
        }}
      >
        {e.kind === "folder" ? (
          <span className="folder-art">
            <Folder size={45} strokeWidth={1.4} fill="currentColor" />
          </span>
        ) : (
          <span className={`file-art art-${e.kind}`}>
            {e.kind === "image" && e.demo ? (
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(demoImage(e))}`}
                alt=""
              />
            ) : e.kind === "doc" ? (
              <span className="paper-art">
                <span className="paper-heading">{e.name.replace(/\.[^.]+$/, "")}</span>
                <span />
                <span />
                <span />
                <span className="short-line" />
                <span />
                <span />
              </span>
            ) : (
              <Icon size={46} strokeWidth={1.25} />
            )}
            {e.kind !== "image" && (
              <span className="extension">{e.name.split(".").pop()?.toUpperCase()}</span>
            )}
          </span>
        )}
        <span className="entry-caption">
          <strong>{e.name}</strong>
          <span>
            {e.kind === "folder"
              ? `${count} ${count === 1 ? "item" : "itens"}`
              : `${bytes(e.size)} · ${formatDate(e.modified)}`}
          </span>
        </span>
      </button>
      <div className="entry-tools">
        {selected.length > 0 ? (
          <button
            className="icon-button check-button"
            aria-label={`Selecionar ${e.name}`}
            aria-pressed={checked}
            onClick={() => toggleSelected(e.id)}
          >
            {checked ? <CheckSquare size={19} /> : <span className="empty-checkbox" />}
          </button>
        ) : e.favorite ? (
          <Star size={14} className="favorite-mark" fill="currentColor" />
        ) : null}
        <button
          className="icon-button more-button"
          aria-label={`Opções de ${e.name}`}
          onClick={() => openSheet("menu", [e.id])}
        >
          <MoreHorizontal size={20} />
        </button>
      </div>
    </article>
  );
}
