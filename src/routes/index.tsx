import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import FileManager from "@/components/files/file-manager";
export const Route = createFileRoute("/")({
  validateSearch: z.object({
    tab: z.string().optional(),
    folder: z.string().optional(),
    q: z.string().optional(),
    type: z.string().optional(),
    sort: z.string().optional(),
  }),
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
        void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
      }}
    />
  );
}
