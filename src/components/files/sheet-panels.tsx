// What each bottom panel holds: adding, naming, sorting, an item's actions, destinations, details and help.
import {
  Folder,
  Star,
  Trash2,
  ChevronRight,
  Upload,
  FolderPlus,
  HardDrive,
  ShieldCheck,
  Check,
  Copy,
  Move,
  Download,
  Share2,
  Pencil,
  Info,
  RotateCcw,
  Camera,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useFiles } from "./context";
import { DemoButton, FormError } from "./controls";
import type { Sheet } from "./use-file-manager";
import { kindLabels, formatDate, sortOptions } from "./catalog";
import { bytes, parentName, validDestination, type Entry } from "./model";

function AddPanel() {
  const { camera, closeSheet, input, openSheet, toggleDemo } = useFiles();
  return (
    <>
      <SheetAction
        icon={FolderPlus}
        title="Nova pasta"
        description="Dê um lugar às suas ideias"
        onClick={() => openSheet("new")}
      />
      <SheetAction
        icon={Upload}
        title="Importar arquivos"
        description="Do seu dispositivo para seu espaço"
        onClick={() => input.current?.click()}
      />
      <SheetAction
        icon={Camera}
        title="Adicionar mídia"
        description="Tire uma foto ou escolha da galeria"
        onClick={() => camera.current?.click()}
      />
      <DemoButton
        mobile
        onClick={() => {
          toggleDemo();
          closeSheet();
        }}
      />
    </>
  );
}

function NamePanel({ creating }: { creating: boolean }) {
  const { name, error, setName, submitName } = useFiles();
  return (
    <form onSubmit={submitName}>
      <label className="field-label" htmlFor="item-name">
        {creating ? "Nome da pasta" : "Nome do item"}
      </label>
      <input
        autoFocus
        id="item-name"
        className="name-input"
        placeholder="Ex.: Meu próximo projeto"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <FormError message={error} />
      <button type="submit" className="primary-button wide">
        {creating ? "Criar pasta" : "Salvar nome"}
        <Check size={17} />
      </button>
    </form>
  );
}

function SortPanel() {
  const { closeSheet, sort, updateSearch } = useFiles();
  return (
    <>
      {sortOptions.map((s) => (
        <button
          className="sort-option"
          key={s.id}
          onClick={() => {
            updateSearch({ sort: s.id });
            closeSheet();
          }}
        >
          <span>
            <strong>{s.label}</strong>
            <small>{s.detail}</small>
          </span>
          {sort === s.id && <Check size={20} />}
        </button>
      ))}
    </>
  );
}

function TrashedMenu({ ids }: { ids: string[] }) {
  const { openSheet, trash } = useFiles();
  return (
    <>
      <SheetAction icon={RotateCcw} title="Restaurar" onClick={() => trash(ids, false)} />
      <SheetAction icon={Info} title="Detalhes" onClick={() => openSheet("details", ids)} />
    </>
  );
}

function EntryMenu({ ids, entry: activeEntry }: { ids: string[]; entry: Entry }) {
  const { copyItems, deliver, favorite, openSheet, trash } = useFiles();
  return (
    <>
      <SheetAction icon={Pencil} title="Renomear" onClick={() => openSheet("rename", ids)} />
      <SheetAction
        icon={Star}
        title={activeEntry.favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        onClick={() => favorite(ids)}
      />
      <div className="sheet-action-grid">
        <SheetAction icon={Move} title="Mover" onClick={() => openSheet("move", ids)} />
        <SheetAction icon={Copy} title="Copiar" onClick={() => openSheet("copy", ids)} />
      </div>
      <SheetAction
        icon={Copy}
        title="Duplicar"
        onClick={() => void copyItems(ids, activeEntry.parent)}
      />
      {activeEntry.kind !== "folder" && (
        <div className="sheet-action-grid">
          <SheetAction icon={Download} title="Baixar" onClick={() => void deliver(ids)} />
          <SheetAction icon={Share2} title="Compartilhar" onClick={() => void deliver(ids, true)} />
        </div>
      )}
      <SheetAction icon={Info} title="Detalhes" onClick={() => openSheet("details", ids)} />
      <SheetAction
        icon={Trash2}
        title="Enviar para lixeira"
        danger
        onClick={() => trash(ids, true)}
      />
    </>
  );
}

function DestinationPanel({ ids }: { ids: string[] }) {
  const { busy, chooseDestination, entries, error } = useFiles();
  return (
    <>
      <button
        className="destination"
        disabled={busy}
        onClick={() => void chooseDestination("root")}
      >
        <HardDrive size={20} />
        <span>
          Meu espaço<small>Pasta principal</small>
        </span>
        <ChevronRight size={17} />
      </button>
      {entries
        .filter((e) => e.kind === "folder" && !e.trashed && validDestination(entries, ids, e.id))
        .map((e) => (
          <button
            className="destination"
            key={e.id}
            disabled={busy}
            onClick={() => void chooseDestination(e.id)}
          >
            <Folder size={21} />
            <span>
              {e.name}
              <small>{parentName(entries, e)}</small>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
      <FormError message={error} />
      {busy && <p>Copiando arquivos…</p>}
    </>
  );
}

function DetailsPanel({ entry: activeEntry }: { entry: Entry }) {
  const { entries } = useFiles();
  return (
    <dl className="details-list">
      <div>
        <dt>Nome</dt>
        <dd>{activeEntry.name}</dd>
      </div>
      <div>
        <dt>Tipo</dt>
        <dd>{kindLabels[activeEntry.kind]}</dd>
      </div>
      <div>
        <dt>Tamanho</dt>
        <dd>{bytes(activeEntry.size)}</dd>
      </div>
      <div>
        <dt>Modificado</dt>
        <dd>{formatDate(activeEntry.modified)}</dd>
      </div>
      <div>
        <dt>Local</dt>
        <dd>{parentName(entries, activeEntry)}</dd>
      </div>
      <div>
        <dt>Origem</dt>
        <dd>{activeEntry.demo ? "Demonstração" : "Importado deste dispositivo"}</dd>
      </div>
    </dl>
  );
}

function HelpPanel() {
  return (
    <div className="help-content">
      <ShieldCheck size={38} />
      <h3>Nenhum arquivo sai daqui.</h3>
      <p>
        O Folio guarda os arquivos importados e suas preferências apenas neste navegador. Não há
        envio de arquivos para um servidor.
      </p>
      <p>
        Renomear, mover e excluir afeta somente as cópias no Folio. Os arquivos originais do
        dispositivo não são alterados.
      </p>
      <div className="info-note">
        Limpar os dados do navegador remove seu espaço. Baixe os arquivos importantes para manter
        uma cópia. O espaço disponível depende do seu dispositivo.
      </div>
      <p>
        O Modo Demo oferece exemplos ilustrativos. PDFs, áudio e vídeo podem ser visualizados ao
        importar arquivos reais, conforme o suporte do navegador.
      </p>
    </div>
  );
}

function EmptyTrashPanel() {
  const { emptyTrash, entries } = useFiles();
  return (
    <>
      <p className="empty-confirm">
        Todos os {entries.filter((e) => e.trashed).length} itens da lixeira serão removidos deste
        espaço. Os originais no dispositivo não serão alterados.
      </p>
      <button className="primary-button danger-button wide" onClick={emptyTrash}>
        Excluir permanentemente <Trash2 size={18} />
      </button>
    </>
  );
}

function SheetAction({
  icon: Icon,
  title,
  description,
  onClick,
  danger = false,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button className={`sheet-action ${danger ? "danger-text" : ""}`} onClick={onClick}>
      <span className="sheet-action-icon">
        <Icon size={21} />
      </span>
      <span>
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
/** The content of the open bottom panel. */
export function SheetPanel({ sheet }: { sheet: Sheet }) {
  const { activeEntry } = useFiles();
  switch (sheet.type) {
    case "add":
      return <AddPanel />;
    case "new":
    case "rename":
      return <NamePanel creating={sheet.type === "new"} />;
    case "sort":
      return <SortPanel />;
    case "menu":
      if (!activeEntry) return null;
      return activeEntry.trashed ? (
        <TrashedMenu ids={sheet.ids} />
      ) : (
        <EntryMenu ids={sheet.ids} entry={activeEntry} />
      );
    case "move":
    case "copy":
      return <DestinationPanel ids={sheet.ids} />;
    case "details":
      return activeEntry ? <DetailsPanel entry={activeEntry} /> : null;
    case "help":
      return <HelpPanel />;
    case "empty":
      return <EmptyTrashPanel />;
  }
}
