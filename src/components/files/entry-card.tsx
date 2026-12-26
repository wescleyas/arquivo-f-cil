// One folder or file, as a card in the grid or a row in the list.
import { memo } from "react";
import { Folder, Star, MoreHorizontal, CheckSquare } from "lucide-react";
import { formatDate, kindIcons } from "./catalog";
import { demoImage } from "./demo";
import { bytes, type Entry } from "./model";

import type { FileManagerState } from "./use-file-manager";

// The picture of a demo image, written once for each one instead of on every drawing.
const demoPictures = new Map<string, string>();
function demoPicture(e: Entry): string {
  let picture = demoPictures.get(e.id);
  if (!picture) {
    picture = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(demoImage(e))}`;
    demoPictures.set(e.id, picture);
  }
  return picture;
}

type Props = {
  entry: Entry;
  /** Whether this item is marked, and whether items are being marked at all. */
  checked: boolean;
  selecting: boolean;
  /** How many items a folder holds. */
  count: number;
  actions: FileManagerState["cardActions"];
};

/** Drawn again only when something about the item itself changes. */
export const EntryCard = memo(function EntryCard({
  entry: e,
  checked,
  selecting,
  count,
  actions,
}: Props) {
  const Icon = kindIcons[e.kind];
  return (
    <article
      className={`entry ${e.kind === "folder" ? "folder-entry" : "file-entry"} ${checked ? "selected" : ""}`}
      data-testid={`entry-${e.id}`}
    >
      <button
        className="entry-open"
        aria-label={`Abrir ${e.name}`}
        onClick={() => actions.enter(e)}
        onPointerDown={(ev) => actions.pointerDown(ev, e)}
        onPointerMove={actions.pointerMove}
        onPointerUp={(ev) => actions.pointerUp(ev, e)}
        onPointerCancel={actions.cancel}
        onContextMenu={(ev) => {
          ev.preventDefault();
          actions.openMenu(e);
        }}
      >
        {e.kind === "folder" ? (
          <span className="folder-art">
            <Folder size={45} strokeWidth={1.4} fill="currentColor" />
          </span>
        ) : (
          <span className={`file-art art-${e.kind}`}>
            {e.kind === "image" && e.demo ? (
              <img src={demoPicture(e)} alt="" decoding="async" />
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
          <strong title={e.name}>{e.name}</strong>
          <span className="entry-meta">
            <span>
              {e.kind === "folder" ? `${count} ${count === 1 ? "item" : "itens"}` : bytes(e.size)}
            </span>
            {e.kind !== "folder" && <span className="entry-date">{formatDate(e.modified)}</span>}
          </span>
        </span>
      </button>
      {(selecting || e.favorite) && (
        <div className="entry-mark">
          {selecting ? (
            <button
              className="icon-button check-button"
              aria-label={`Selecionar ${e.name}`}
              aria-pressed={checked}
              onClick={() => actions.toggleSelected(e.id)}
            >
              {checked ? <CheckSquare size={20} /> : <span className="empty-checkbox" />}
            </button>
          ) : (
            <span className="favorite-mark" role="img" aria-label="Favorito">
              <Star size={14} fill="currentColor" />
            </span>
          )}
        </div>
      )}
      <div className="entry-tools">
        <button
          className="icon-button more-button"
          aria-label={`Opções de ${e.name}`}
          onClick={() => actions.openMenu(e)}
        >
          <MoreHorizontal size={20} />
        </button>
      </div>
    </article>
  );
});
