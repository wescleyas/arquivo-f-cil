// Rules of the new-version notice that need no phone: reading a published release and deciding whether to tell.

export type Release = {
  version: string;
  /** What changed, in one short line; empty when the release says nothing. */
  notes: string;
  /** The address that always gives the newest installable file, or the release's page when it has none. */
  url: string;
};

/** A version as numbers (1.2.0, v1.2, 1.2.0+7); null when it is not one. */
export function parseVersion(text: string): number[] | null {
  const match = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\+.*)?$/i.exec(text.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)];
}

/** Whether a published version is newer than the installed one. Unreadable versions are never newer. */
export function isNewer(published: string, installed: string): boolean {
  const a = parseVersion(published);
  const b = parseVersion(installed);
  if (!a || !b) return false;
  for (let index = 0; index < 3; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
}

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The newest release as GitHub answers it, reduced to what the notice shows; null when it is not a usable release. */
export function readRelease(answer: unknown, repo: string): Release | null {
  if (typeof answer !== "object" || answer === null) return null;
  const release = answer as Record<string, unknown>;
  const numbers = parseVersion(text(release["tag_name"]));
  if (!numbers || release["draft"] === true || release["prerelease"] === true) return null;
  const assets = Array.isArray(release["assets"]) ? (release["assets"] as Record<string, unknown>[]) : [];
  const file = assets.map((asset) => text(asset?.["name"])).find((name) => name.toLowerCase().endsWith(".apk"));
  const page = text(release["html_url"]) || `https://github.com/${repo}/releases/latest`;
  const line = text(release["body"])
    .split(/\r?\n/)
    .map((part) => part.replace(/^[#>*\-\s]+/, "").trim())
    .find(Boolean);
  return {
    version: numbers.join("."),
    notes: line ? (line.length > 120 ? `${line.slice(0, 117).trimEnd()}…` : line) : "",
    // The same address serves every future version, so nothing has to be generated to install the next one.
    url: file ? `https://github.com/${repo}/releases/latest/download/${encodeURIComponent(file)}` : page,
  };
}

/** Whether to show the notice: the release is newer than what is installed and was not put off with "Depois". */
export const shouldNotify = (release: Release | null, installed: string, dismissed: string | null): release is Release =>
  release !== null && isNewer(release.version, installed) && release.version !== dismissed;
