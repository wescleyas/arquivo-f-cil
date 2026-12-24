// The folders and files of the open tab, or what to say when there are none.
import { FolderOpen, Plus, Upload, CheckSquare } from "lucide-react";
import { useFiles } from "./context";
import { searchCopy, tabCopy } from "./catalog";
import { EntryCard } from "./entry-card";

export function EntriesArea() {
  const { all, files, filter, folders, input, openSheet, query, selected, setSelected, tab, view } =
    useFiles();
  const searching = Boolean(query || filter);
  const copy = searching ? searchCopy : tabCopy[tab];
  return (
    <div className={`entries-area ${view}`}>
      {folders.length > 0 && (
        <section className="file-section">
          <div className="section-heading">
            <h2>
              Pastas <span>{folders.length}</span>
            </h2>
            <button onClick={() => openSheet("new")}>
              <Plus size={15} /> Nova pasta
            </button>
          </div>
          <div className="folder-grid">
            {folders.map((e) => (
              <EntryCard key={e.id} entry={e} />
            ))}
          </div>
        </section>
      )}
      {files.length > 0 && (
        <section className="file-section">
          <div className="section-heading">
            <h2>
              {query || filter ? searchCopy.section : tabCopy[tab].section}{" "}
              <span>{files.length}</span>
            </h2>
            {tab === "trash" ? (
              <button className="danger-text" onClick={() => openSheet("empty")}>
                Esvaziar lixeira
              </button>
            ) : (
              <button
                onClick={() => {
                  setSelected(selected.length ? [] : all.map((e) => e.id));
                }}
              >
                <CheckSquare size={15} />
                {selected.length ? "Cancelar seleção" : "Selecionar"}
              </button>
            )}
          </div>
          {view === "list" && (
            <div className="list-heading">
              <span>Nome</span>
              <span>Tamanho</span>
              <span>Modificado</span>
              <span />
            </div>
          )}
          <div className="file-grid">
            {files.map((e) => (
              <EntryCard key={e.id} entry={e} />
            ))}
          </div>
        </section>
      )}
      {!all.length && (
        <section className="empty-state">
          <span>
            <FolderOpen size={40} strokeWidth={1.25} />
          </span>
          <h2>{copy.emptyTitle}</h2>
          <p>{copy.emptyText}</p>
          {tab === "files" && !query && !filter && (
            <button className="primary-button" onClick={() => input.current?.click()}>
              <Upload size={17} /> Importar arquivos
            </button>
          )}
        </section>
      )}
    </div>
  );
}
