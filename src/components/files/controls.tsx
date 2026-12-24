// Small controls the file manager repeats in more than one place.
import { Moon, Sparkles, Sun } from "lucide-react";
import { useFiles } from "./context";

export function ThemeToggle({ className, size }: { className: string; size: number }) {
  const { dark, setDark } = useFiles();
  return (
    <button
      className={className}
      aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
      onClick={() => setDark(!dark)}
    >
      {dark ? <Sun size={size} /> : <Moon size={size} />}
    </button>
  );
}

export function DemoButton({ mobile = false, onClick }: { mobile?: boolean; onClick: () => void }) {
  const { demo } = useFiles();
  return (
    <button
      className={`demo-button ${mobile ? "mobile-demo " : ""}${demo ? "enabled" : ""}`}
      onClick={onClick}
    >
      <Sparkles size={18} />
      <span>Modo Demo</span>
      <span className="demo-switch">
        <span />
      </span>
    </button>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="form-error" role="alert">
      {message}
    </p>
  );
}
