// Finding and arranging: the search box, sort and view buttons, recent searches and the type filter.
import { Search, LayoutGrid, List, ChevronDown, ArrowUpDown, X, Check } from "lucide-react";
import { useFiles } from "./context";
import { categories } from "./catalog";

const fileCount = (n: number) => `${n} ${n === 1 ? "arquivo" : "arquivos"}`;

export function SearchRow() {
  const { mobileSearch, openSheet, query, setView, updateSearch, view } = useFiles();
  return (
    <div className={`search-row ${mobileSearch ? "expanded" : ""}`}>
      <label className="search-box">
        <Search size={19} />
        <input
          aria-label="Buscar nos arquivos"
          placeholder="Buscar arquivos…"
          value={query}
          onChange={(e) => updateSearch({ q: e.target.value })}
        />
        {query ? (
          <button
            className="icon-button"
            aria-label="Limpar busca"
            onClick={() => updateSearch({ q: "" })}
          >
            <X size={17} />
          </button>
        ) : (
          <kbd>/</kbd>
        )}
      </label>
      <button
        className="outline-button sort-button"
        aria-label="Ordenar"
        onClick={() => openSheet("sort")}
      >
        <ArrowUpDown size={17} />
        <span>Ordenar</span>
        <ChevronDown size={14} />
      </button>
      <div className="view-switch" aria-label="Visualização">
        <button
          className={view === "grid" ? "active" : ""}
          aria-label="Visualização em grade"
          aria-pressed={view === "grid"}
          onClick={() => setView("grid")}
        >
          <LayoutGrid size={18} />
        </button>
        <button
          className={view === "list" ? "active" : ""}
          aria-label="Visualização em lista"
          aria-pressed={view === "list"}
          onClick={() => setView("list")}
        >
          <List size={19} />
        </button>
      </div>
    </div>
  );
}

export function SearchHistory() {
  const { history, query, updateSearch } = useFiles();
  const others = history.filter((h) => h !== query);
  if (!query || others.length === 0) return null;
  return (
    <div className="search-history">
      <span>Buscas recentes</span>
      {others.slice(0, 3).map((h) => (
        <button key={h} onClick={() => updateSearch({ q: h })}>
          {h}
        </button>
      ))}
    </div>
  );
}

export function Categories() {
  const { counts, filter, tab, updateSearch } = useFiles();
  if (tab === "trash") return null;
  return (
    <section className="categories" aria-label="Filtrar por tipo">
      {categories.map((c) => (
        <button
          key={c.kind}
          className={`category ${filter === c.kind ? "active" : ""}`}
          onClick={() => updateSearch({ type: filter === c.kind ? "" : c.kind })}
        >
          <span className={`category-icon tone-${c.kind}`}>
            <c.icon size={21} strokeWidth={1.7} />
          </span>
          <span className="category-label">
            <strong>{c.name}</strong>
            <span>{fileCount(counts.kinds[c.kind] ?? 0)}</span>
          </span>
          {filter === c.kind && <Check size={15} />}
        </button>
      ))}
    </section>
  );
}

export function ResultsLabel() {
  const { all, filter, query, updateSearch } = useFiles();
  if (!query && !filter) return null;
  return (
    <div className="results-label">
      <span>
        {all.length} resultado{all.length === 1 ? "" : "s"} {query && <>para “{query}”</>}
      </span>
      <button onClick={() => updateSearch({ q: "", type: "" })}>
        Limpar filtros <X size={14} />
      </button>
    </div>
  );
}
