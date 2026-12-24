// The top bar: where the person is, and the search and theme buttons of small screens.
import { Search, ChevronRight, HardDrive, Moon, Sun, Leaf } from "lucide-react";
import { useFiles } from "./context";
import { tabs } from "./catalog";
import { ThemeToggle } from "./controls";

export function Topbar() {
  const { changeTab, crumbs, mobileSearch, openFolder, openSheet, setMobileSearch, tab } =
    useFiles();
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <button onClick={() => changeTab("files")}>
          <HardDrive size={16} />
          <span>Meu espaço</span>
        </button>
        <ChevronRight size={14} />
        {crumbs.length ? (
          crumbs.map((e) => (
            <span key={e.id}>
              <button onClick={() => openFolder(e.id)}>{e.name}</button>
              <ChevronRight size={14} />
            </span>
          ))
        ) : (
          <strong>{tabs.find((t) => t.id === tab)?.name}</strong>
        )}
      </div>
      <div className="topbar-right">
        <span className="local-badge">
          <span className="status-dot" /> 100% local
        </span>
        <button
          className="icon-button mobile-only"
          aria-label="Buscar arquivos"
          onClick={() => setMobileSearch(!mobileSearch)}
        >
          <Search size={20} />
        </button>
        <ThemeToggle className="icon-button mobile-only" size={20} />
        <button
          className="help-button"
          onClick={() => openSheet("help")}
          aria-label="Sobre seu espaço pessoal"
        >
          <Leaf size={18} />
        </button>
      </div>
    </header>
  );
}
