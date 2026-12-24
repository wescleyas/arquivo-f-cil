// The controls at the bottom of small screens: the add button, the tabs and the bar of a selection.
import { Star, Trash2, Plus, X, Copy, Move, Share2, RotateCcw } from "lucide-react";
import { useFiles } from "./context";
import { tabs } from "./catalog";

export function AddButton() {
  const { openSheet } = useFiles();
  return (
    <button className="fab" aria-label="Adicionar" onClick={() => openSheet("add")}>
      <Plus size={25} />
      <span>Adicionar</span>
    </button>
  );
}

export function BottomNav() {
  const { changeTab, tab } = useFiles();
  return (
    <nav className="bottom-nav" aria-label="Navegação móvel">
      {tabs.map((t) => (
        <button key={t.id} className={tab === t.id ? "active" : ""} onClick={() => changeTab(t.id)}>
          <t.icon size={21} />
          <span>{t.name}</span>
        </button>
      ))}
    </nav>
  );
}

export function SelectionBar() {
  const { deliver, favorite, openSheet, selected, setSelected, tab, trash } = useFiles();
  if (selected.length === 0) return null;
  return (
    <div className="selection-bar">
      <button className="icon-button" aria-label="Cancelar seleção" onClick={() => setSelected([])}>
        <X size={19} />
      </button>
      <strong>
        {selected.length}
        <span> selecionados</span>
      </strong>
      {tab === "trash" ? (
        <button onClick={() => trash(selected, false)}>
          <RotateCcw size={20} />
          <span>Restaurar</span>
        </button>
      ) : (
        <>
          <button onClick={() => openSheet("move", selected)}>
            <Move size={20} />
            <span>Mover</span>
          </button>
          <button onClick={() => openSheet("copy", selected)}>
            <Copy size={20} />
            <span>Copiar</span>
          </button>
          <button onClick={() => favorite(selected)}>
            <Star size={20} />
            <span>Favoritar</span>
          </button>
          <button onClick={() => void deliver(selected, true)}>
            <Share2 size={20} />
            <span>Compartilhar</span>
          </button>
          <button onClick={() => trash(selected, true)}>
            <Trash2 size={20} />
            <span>Lixeira</span>
          </button>
        </>
      )}
    </div>
  );
}
