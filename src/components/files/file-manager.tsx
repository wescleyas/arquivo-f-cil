// The file manager screen. It only arranges its parts; what they show and do comes from useFileManager.
import { lazy, Suspense, useEffect, useState } from "react";
import { ShieldCheck, Upload } from "lucide-react";
import { Toaster } from "sonner";
import { AddButton, BottomNav, SelectionBar } from "./bottom-nav";
import { FileManagerContext } from "./context";
import { EntriesArea } from "./entries-area";
import { PageHeading, SpaceCard } from "./overview";
import { Sidebar } from "./sidebar";
import { Categories, ResultsLabel, SearchHistory, SearchRow } from "./toolbar";
import { Topbar } from "./topbar";
import { useFileManager, type SearchState } from "./use-file-manager";

// The bottom panel and the quick viewer are not needed to draw the screen: they are fetched right after it, so the
// first screen arrives lighter and they are already there by the first tap.
const loadSheet = () => import("./action-sheet");
const loadPreview = () => import("./preview");
const ActionSheet = lazy(() => loadSheet().then((m) => ({ default: m.ActionSheet })));
const Preview = lazy(() => loadPreview().then((m) => ({ default: m.Preview })));

export default function FileManager({
  search,
  updateSearch,
}: {
  search: SearchState;
  updateSearch: (patch: SearchState) => void;
}) {
  const state = useFileManager(search, updateSearch);
  const { dark, demo, dragging, ready, preview, input, camera } = state;
  const { importFiles, setDragging, setPreview, deliver } = state;
  const [panels, setPanels] = useState(false);
  useEffect(() => {
    void Promise.all([loadSheet(), loadPreview()]).then(
      () => setPanels(true),
      () => setPanels(true),
    );
  }, []);
  return (
    <FileManagerContext.Provider value={state}>
      <div className={`file-app ${dark ? "dark" : ""}`}>
        <Sidebar />
        <div className="main-shell">
          <Topbar />
          <main
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length) void importFiles(e.dataTransfer.files);
            }}
          >
            <PageHeading />
            <SpaceCard />
            <SearchRow />
            <SearchHistory />
            <Categories />
            <ResultsLabel />
            <EntriesArea />
            <footer className="content-footer">
              <ShieldCheck size={14} />
              <span>Feito para organizar. Projetado para respeitar sua privacidade.</span>
              <span className="demo-foot">
                {demo ? "Você está no Modo Demo" : "Tudo salvo neste navegador"}
              </span>
            </footer>
            {dragging && (
              <div className="drop-zone">
                <Upload size={36} />
                <strong>Solte os arquivos aqui</strong>
                <span>Seus originais permanecem intactos.</span>
              </div>
            )}
          </main>
        </div>
        <AddButton />
        <BottomNav />
        <SelectionBar />
        <input
          ref={input}
          className="hidden"
          aria-label="Importar arquivos locais"
          type="file"
          multiple
          onChange={(e) => {
            if (e.target.files) void importFiles(e.target.files);
          }}
        />
        <input
          ref={camera}
          className="hidden"
          aria-label="Adicionar mídia"
          type="file"
          accept="image/*,video/*,audio/*"
          capture="environment"
          multiple
          onChange={(e) => {
            if (e.target.files) void importFiles(e.target.files);
          }}
        />
        {panels && (
          <Suspense fallback={null}>
            <ActionSheet />
            <Preview
              entry={preview}
              onClose={() => setPreview(null)}
              onDownload={(e) => void deliver([e.id])}
            />
          </Suspense>
        )}
        <Toaster position="bottom-center" richColors theme={dark ? "dark" : "light"} />
        <span className="sr-only" aria-live="polite">
          {ready ? "Seu espaço está pronto" : "Carregando seu espaço"}
        </span>
      </div>
    </FileManagerContext.Provider>
  );
}
