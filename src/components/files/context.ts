import { createContext, useContext } from "react";
import type { FileManagerState } from "./use-file-manager";

export const FileManagerContext = createContext<FileManagerState | null>(null);

/** The file manager's state and actions, for any part of its screen. */
export function useFiles(): FileManagerState {
  const state = useContext(FileManagerContext);
  if (!state) throw new Error("useFiles precisa estar dentro do gerenciador de arquivos.");
  return state;
}
