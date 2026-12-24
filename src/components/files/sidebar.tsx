// The side column of wide screens: tabs, device shortcuts and the privacy note.
import {
  FolderOpen,
  ArrowUpRight,
  HardDrive,
  ShieldCheck,
  Moon,
  Sun,
  Sparkles,
} from "lucide-react";
import { useFiles } from "./context";
import { tabs } from "./catalog";
import { DemoButton, ThemeToggle } from "./controls";

export function Sidebar() {
  const { busy, changeTab, entries, openLocalFolder, openSheet, tab, toggleDemo } = useFiles();
  return (
    <aside className="sidebar">
      <button className="brand" onClick={() => changeTab("files")} aria-label="Folio — início">
        <span className="brand-mark">
          <FolderOpen size={23} strokeWidth={1.8} />
        </span>
        <span>
          folio<span className="brand-dot">.</span>
        </span>
      </button>
      <div className="workspace-label">SEU ESPAÇO</div>
      <nav aria-label="Navegação principal">
        {tabs.map((t) => (
          <button
            key={t.id}
            aria-label={t.name}
            onClick={() => changeTab(t.id)}
            className={`nav-item ${tab === t.id ? "active" : ""}`}
          >
            <t.icon size={20} />
            <span>{t.name}</span>
            {t.id === "favorites" && (
              <span className="nav-count">
                {entries.filter((e) => e.favorite && !e.trashed).length}
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className="sidebar-divider" />
      <div className="workspace-label">NESTE DISPOSITIVO</div>
      <button
        className="nav-item local-link"
        onClick={() => void openLocalFolder()}
        disabled={busy}
      >
        <HardDrive size={19} />
        <span>Arquivos locais</span>
        <ArrowUpRight size={15} />
      </button>
      <DemoButton onClick={toggleDemo} />
      <div className="sidebar-bottom">
        <div className="privacy-card">
          <span className="privacy-icon">
            <ShieldCheck size={23} />
          </span>
          <strong>Seus arquivos. Só seus.</strong>
          <p>
            Tudo fica no seu dispositivo.
            <br />
            Sem contas, sem nuvem.
          </p>
          <button onClick={() => openSheet("help")}>
            Saiba mais <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="sidebar-footer">
          <span>
            <span className="status-dot" /> Espaço pessoal
          </span>
          <ThemeToggle className="icon-button" size={18} />
        </div>
      </div>
    </aside>
  );
}
