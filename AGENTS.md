<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## App architecture
- Keep the file manager domain and browser storage in `src/components/files`; it intentionally requires no backend and never modifies original device files.
- Inside `src/components/files`, keep each concern in its own file so no file grows into a monolith again: pure rules in `model.ts` (tested in `src/test`), wording and fixed lists in `catalog.ts`, browser storage in `storage.ts`, state and actions in the `useFileManager` hook, and screen parts as small components that read it through `useFiles()`.
- Persist metadata/preferences in localStorage and imported binary content in IndexedDB; browser APIs must run only in effects or user actions to preserve SSR.
- Use manifest-only PWA metadata, without an app-shell service worker; installability must not introduce stale preview caches.
- The phone app in `expo/` is independent of the web file manager and shares no code or data with it. It browses only the phone's own memory, by path, with Android 11+ "all files" access (`MANAGE_EXTERNAL_STORAGE`); the user had pendrive support and the system folder picker removed, so there is no other route in and other phones get a plain "unavailable" state.
- Where the phone memory sits, the all-files access check, content addresses for opening files and zip reading/extraction (streamed natively, so large zips never load into JS memory; what to extract is decided by `planExtraction` in `lib/files.ts`) live in the local Android module `expo/modules/storage-volumes`, loaded optionally; every screen must keep working when it is missing (iPhone, Quick view, older installs).
- In `expo/`, screens in `app/` only compose: rules that need no phone go in `lib/files.ts` (tested with `bun test`), phone access in `lib/device-files.ts`, Quick view example data in `lib/example-files.ts`, hooks in `lib/use-*.ts`, and shared file-browser pieces in `components/files/` (one item construction, `ItemRow`/`ItemTile`, serves the list and the two-column grid everywhere), so a rule or a row is written once.
- The phone app learns of a new version from the latest release of the public GitHub repository named once in `expo/lib/update-source.ts` (no backend); the rules live in `lib/updates.ts`, and the install address is always the repository's fixed `releases/latest/download/<file>.apk`.
- Folders are listed and ordered (`listFolder`, read through `readFolder`) and measured (`folderStats`) in the native module on its own threads, never by walking or sorting them on the JS thread, so a big folder cannot freeze the screen; the JS `sortEntries` is the same order for Quick view and older installs; photos and videos open in the app's own viewer (`app/viewer.tsx`, pieces in `components/viewer/`), with `expo-video` loaded optionally.
- Every change to the phone app that the user will install raises `version` (and Android `versionCode`) in `expo/app.json`: the update notice compares that number with the GitHub release tag, so a build published under a tag it does not carry would announce itself forever.
- Actions on a file are written once and shared by the folder screen and the viewer: deletion in `lib/use-remove.ts`, the details sheet through `lib/details-route.ts`; shortcuts to places apps hide deep in the memory (WhatsApp) are found by `whatsappPlaces` in `lib/files.ts`.
- In `expo/`, every list of files comes from one `Source` (a folder, a gathering by key, or a search) read by `readSource`; gatherings by kind, searches and the space-by-kind summary walk the memory in the native module (`findFiles`, `spaceByKind`), and each gathering is declared once in `collectionList` in `lib/files.ts`, so a new one needs no new screen.
- Deleting in the phone app moves the item to the app's own trash (`lib/trash.ts`: a hidden folder at the top of the memory, each item beside a note of where it came from), because Android has none; only the trash screen deletes for good. Moving into it, listing, restoring and erasing run in the native module: `expo-file-system` refuses to create anything at a path that does not exist yet outside the app's own folders.
- The cleaning tools (`lib/cleanup.ts`, searches in the native module, what counts as a leftover or the best copy in `lib/files.ts`) only find and suggest; removal always goes through `useRemove`, so it lands in the trash.
- A screen reads an address from its route through `fromRoute` (`lib/device-files.ts`): the router hands params over decoded, and addresses are compared and used encoded.
- In `expo/`, every change to the memory is announced with `foldersChanged([addresses touched])` (`lib/pending.ts`): only folders at, above or under those addresses are measured again (`changedSince` in `lib/files.ts`), so a call without addresses re-measures everything and is the exception. Small pictures of photos and videos are made and kept by the native module (`photoThumb`/`videoThumb`, read through `usePicture`), never decoded from the full file in a list.
- In the web file manager, counts come from one pass (`tally` in `model.ts`) and `EntryCard` is memoized with the stable `cardActions`, so a card is redrawn only when its item changes; the bottom panel and the quick viewer are loaded after the first screen, not with it.
