// The heading of the open tab or folder and the summary card of the home screen.
import { FolderOpen, HardDrive, Info } from "lucide-react";
import { useFiles } from "./context";
import { tabCopy } from "./catalog";
import { bytes } from "./model";

export function PageHeading() {
  const { activeFolder, busy, openLocalFolder, tab } = useFiles();
  return (
    <section className="page-heading">
      <div>
        <div className="eyebrow">UM LUGAR PARA TUDO</div>
        <h1>{activeFolder && tab === "files" ? activeFolder.name : tabCopy[tab].heading}</h1>
        <p>{tabCopy[tab].subtitle}</p>
      </div>
      <button
        className="primary-button open-folder"
        aria-label="Abrir pasta"
        disabled={busy}
        onClick={() => void openLocalFolder()}
      >
        <FolderOpen size={18} />
        <span>{busy ? "Importando…" : "Abrir pasta"}</span>
      </button>
    </section>
  );
}

export function SpaceCard() {
  const { demo, fileCount, isHome, openSheet, total } = useFiles();
  if (!isHome) return null;
  return (
    <div className="space-card">
      <span className="space-card-icon">
        <HardDrive size={23} />
      </span>
      <div className="space-text">
        <strong>Um espaço que é seu</strong>
        <p>
          {fileCount} arquivos · {bytes(total)}{" "}
          {demo ? "na demonstração" : "organizados localmente"}
        </p>
      </div>
      <div className="space-meter">
        <div className="meter-track">
          <span />
          <span />
          <span />
          <span />
        </div>
        <span>Organizado, do seu jeito</span>
      </div>
      <button
        onClick={() => openSheet("help")}
        className="icon-button"
        aria-label="Informações sobre armazenamento"
      >
        <Info size={18} />
      </button>
    </div>
  );
}
