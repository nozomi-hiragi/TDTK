type ProjectLocation = {
  label: string;
  path: string;
};

type DirectoryEntry = {
  name: string;
  path: string;
};

type ProjectStats = {
  sourceFiles: number;
  totalBytes: number;
  totalFiles: number;
};

type FileDetails = {
  declarations: string[];
  exports: string[];
  imports: string[];
  language: string;
  lines: number;
};

type ProjectNode = {
  children?: ProjectNode[];
  details?: FileDetails;
  name: string;
  path: string;
  type: "directory" | "file";
};

type ProjectStructureResponse = {
  root: ProjectNode;
  stats: ProjectStats;
};

const projectPathInput = query<HTMLInputElement>("#project-path");
const shortcutList = query("#shortcut-list");
const browserPath = query("#browser-path");
const parentButton = query<HTMLButtonElement>("#parent-button");
const directoryList = query("#directory-list");
const statusNode = query("#status");
const badge = query("#analysis-badge");
const totalFiles = query("#total-files");
const sourceFiles = query("#source-files");
const totalSize = query("#total-size");
const treeOutput = query("#tree-output");
const scanButton = query<HTMLButtonElement>("#scan-button");

scanButton.addEventListener("click", analyzeCurrentPath);
parentButton.addEventListener("click", () => {
  const parentPath = parentButton.dataset.path;

  if (parentPath) {
    loadDirectories(parentPath);
  }
});

loadProjectLocations();

async function analyzeCurrentPath() {
  const path = projectPathInput.value.trim();

  if (path.length === 0) {
    setStatus("Waiting for project path", "Idle", "alert-success");
    return;
  }

  setStatus("Analyzing with ts-morph", "Parsing", "alert-info");

  try {
    const response = await fetchJson<ProjectStructureResponse>(
      "/api/project-structure",
      {
        body: JSON.stringify({ path }),
        headers: { "content-type": "application/json" },
        method: "POST",
      },
    );

    totalFiles.textContent = String(response.stats.totalFiles);
    sourceFiles.textContent = String(response.stats.sourceFiles);
    totalSize.textContent = formatBytes(response.stats.totalBytes);
    treeOutput.replaceChildren(renderNode(response.root));
    setStatus("Project structure loaded", "Ready", "alert-success");
  } catch (error) {
    treeOutput.replaceChildren(
      renderMessage(errorMessage(error), "alert-error"),
    );
    setStatus("Unable to analyze path", "Error", "alert-error");
  }
}

async function loadProjectLocations() {
  try {
    const result = await fetchJson<{ locations: ProjectLocation[] }>(
      "/api/project-locations",
    );

    shortcutList.replaceChildren(
      ...result.locations.map((location) => createShortcutButton(location)),
    );

    if (result.locations[0]) {
      projectPathInput.value = result.locations[0].path;
      await loadDirectories(result.locations[0].path);
    }
  } catch (error) {
    shortcutList.replaceChildren(
      renderMessage(errorMessage(error), "alert-error"),
    );
  }
}

function createShortcutButton(location: ProjectLocation) {
  const button = document.createElement("button");
  button.className = "btn btn-sm btn-outline";
  button.type = "button";
  button.textContent = location.label;
  button.addEventListener("click", async () => {
    projectPathInput.value = location.path;
    await loadDirectories(location.path);
  });
  return button;
}

async function loadDirectories(path: string) {
  browserPath.textContent = path;
  directoryList.replaceChildren(
    renderMessage("Loading directories", "alert-info"),
  );

  try {
    const result = await fetchJson<{
      directories: DirectoryEntry[];
      parent: string | null;
      path: string;
    }>("/api/directories?path=" + encodeURIComponent(path));

    projectPathInput.value = result.path;
    parentButton.disabled = !result.parent;
    parentButton.dataset.path = result.parent ?? "";

    if (result.directories.length === 0) {
      directoryList.replaceChildren(
        renderMessage("No child directories found."),
      );
      return;
    }

    directoryList.replaceChildren(
      ...result.directories.map((directory) =>
        createDirectoryButton(directory)
      ),
    );
  } catch (error) {
    directoryList.replaceChildren(
      renderMessage(errorMessage(error), "alert-error"),
    );
  }
}

function createDirectoryButton(directory: DirectoryEntry) {
  const button = document.createElement("button");
  button.className = "btn btn-sm";
  button.type = "button";
  button.textContent = directory.name;
  button.title = directory.path;
  button.addEventListener("click", async () => {
    projectPathInput.value = directory.path;
    await loadDirectories(directory.path);
  });
  return button;
}

function renderNode(node: ProjectNode): Node {
  if (node.type === "directory") {
    const details = document.createElement("details");
    details.className = "collapse collapse-arrow bg-base-100";
    details.open = node.path === "";

    const summary = document.createElement("summary");
    summary.className = "collapse-title";
    summary.textContent = node.name;
    details.append(summary);

    const group = document.createElement("div");
    group.className = "collapse-content tree-group";
    for (const child of node.children ?? []) {
      group.append(renderNode(child));
    }
    details.append(group);
    return details;
  }

  const item = document.createElement("article");
  item.className = "rounded-box tree-file";

  const name = document.createElement("strong");
  name.className = "file-name";
  name.textContent = node.name;
  item.append(name);

  const meta = document.createElement("span");
  const detail = node.details;
  meta.className = "file-meta";
  meta.textContent = detail
    ? [
      detail.language,
      `${detail.lines} lines`,
      `${detail.imports.length} imports`,
    ].join(" / ")
    : "asset";
  item.append(meta);

  if (detail && (detail.declarations.length > 0 || detail.exports.length > 0)) {
    const facts = document.createElement("small");
    facts.className = "file-facts";
    facts.textContent = [
      detail.declarations.length
        ? "declares " + detail.declarations.slice(0, 4).join(", ")
        : "",
      detail.exports.length
        ? "exports " + detail.exports.slice(0, 4).join(", ")
        : "",
    ].filter(Boolean).join(" / ");
    item.append(facts);
  }

  return item;
}

function renderMessage(message: string, tone = "") {
  const node = document.createElement("p");
  node.className = ["alert", "compact-alert", tone].filter(Boolean).join(" ");
  node.textContent = message;
  return node;
}

function setStatus(message: string, badgeText: string, tone: string) {
  statusNode.className = ["alert", "status-alert", tone].filter(Boolean).join(
    " ",
  );
  statusNode.replaceChildren(document.createTextNode(message));
  badge.textContent = badgeText;
  badge.className = "badge badge-lg";
  if (tone === "alert-success") badge.classList.add("badge-success");
  if (tone === "alert-info") badge.classList.add("badge-info");
  if (tone === "alert-error") badge.classList.add("badge-error");
}

async function fetchJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error ?? "Request failed.");
  }

  return result;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) {
    return bytes + " B";
  }

  if (bytes < 1024 * 1024) {
    return Math.round(bytes / 1024) + " KB";
  }

  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

function query<T extends Element = Element>(selector: string) {
  const element = document.querySelector<T>(selector);

  if (!element) {
    throw new Error(`Missing element: ${selector}`);
  }

  return element;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Request failed.";
}
