import { createFileRoute } from "@tanstack/react-router";
import FileManager from "@/components/files/file-manager";
import type { SearchState } from "@/components/files/use-file-manager";

const searchKeys = ["tab", "folder", "q", "type", "sort"] as const;
export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): SearchState => {
    const result: SearchState = {};
    for (const key of searchKeys) {
      const value = search[key];
      if (typeof value === "string") result[key] = value;
      else if (typeof value === "number") result[key] = String(value);
    }
    return result;
  },
  head: () => ({
    meta: [
      { title: "Folio — Seus arquivos, em ordem" },
      {
        name: "description",
        content:
          "Um espaço simples e privado para organizar, explorar e cuidar dos seus arquivos. Tudo no seu dispositivo.",
      },
      { property: "og:title", content: "Folio — Seus arquivos, em ordem" },
      {
        property: "og:description",
        content: "Organize seus arquivos com simplicidade. Sem contas, sem nuvem, só você.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <FileManager
      search={search}
      updateSearch={(patch) => {
        // Typing in the search box changes the address without adding a step to the browser's Back for each letter.
        const typing = Object.keys(patch).every((key) => key === "q");
        void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: typing });
      }}
    />
  );
}
