import type { Context } from "hono";

export default function Home(c: Context) {
  return c.render(
    <main class="page-shell">
      <style dangerouslySetInnerHTML={{ __html: styles }} />
      <header class="app-header">
        <a class="brand" href="/">
          <span class="brand-mark" aria-hidden="true">T</span>
          <span>
            <strong>TDTK</strong>
            <small>Trace Dependency Tracking Kit</small>
          </span>
        </a>
        <nav class="header-nav" aria-label="Primary">
          <a href="#project-picker">Project</a>
          <a href="/api">API</a>
        </nav>
      </header>

      <section class="workspace" aria-labelledby="page-title">
        <div class="intro">
          <p class="eyebrow">HONOX + ts-morph</p>
          <h1 id="page-title">Project file explorer</h1>
          <p class="lead">
            Pick a server-side project path and TDTK will explore files under
            that root without uploading file contents through the browser.
          </p>
        </div>

        <section id="project-picker" class="tool-panel">
          <div
            class="shortcut-row"
            id="shortcut-row"
            aria-label="Project shortcuts"
          >
            <span>Start from</span>
            <div id="shortcut-list" class="shortcut-list"></div>
          </div>

          <form class="path-form" id="project-form">
            <label class="path-input">
              <span>Project root path</span>
              <input
                id="project-path"
                name="path"
                placeholder="Select a project folder"
                spellcheck={false}
                type="text"
              />
            </label>
            <button class="scan-button" type="submit">Scan</button>
            <div class="status" id="status" role="status">
              Waiting for project path
            </div>
          </form>

          <div class="directory-browser" aria-label="Directory browser">
            <div class="browser-heading">
              <strong id="browser-path">
                Choose a shortcut to browse directories
              </strong>
              <button id="parent-button" type="button" disabled>Parent</button>
            </div>
            <div id="directory-list" class="directory-list">
              <p class="empty-state compact">No directory loaded.</p>
            </div>
          </div>

          <div class="summary-grid" aria-label="Project summary">
            <div>
              <span>Total files</span>
              <strong id="total-files">0</strong>
            </div>
            <div>
              <span>Source files</span>
              <strong id="source-files">0</strong>
            </div>
            <div>
              <span>Total size</span>
              <strong id="total-size">0 KB</strong>
            </div>
          </div>
        </section>

        <section class="structure-panel" aria-labelledby="structure-title">
          <div class="panel-heading">
            <div>
              <p class="section-kicker">File structure</p>
              <h2 id="structure-title">Project root</h2>
            </div>
            <span class="badge" id="analysis-badge">Idle</span>
          </div>
          <div id="tree-output" class="tree-output">
            <p class="empty-state">
              Enter a server path to render its file tree.
            </p>
          </div>
        </section>
      </section>

      <script
        type="module"
        dangerouslySetInnerHTML={{ __html: clientScript }}
      />
    </main>,
    {
      title: "TDTK - Project file explorer",
      description:
        "TDTK uses HONOX and ts-morph to render project file structure from a selected folder.",
    },
  );
}

const clientScript = `
const projectForm = document.querySelector("#project-form");
const projectPathInput = document.querySelector("#project-path");
const shortcutList = document.querySelector("#shortcut-list");
const browserPath = document.querySelector("#browser-path");
const parentButton = document.querySelector("#parent-button");
const directoryList = document.querySelector("#directory-list");
const statusNode = document.querySelector("#status");
const badge = document.querySelector("#analysis-badge");
const totalFiles = document.querySelector("#total-files");
const sourceFiles = document.querySelector("#source-files");
const totalSize = document.querySelector("#total-size");
const treeOutput = document.querySelector("#tree-output");

loadProjectLocations();

projectForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const path = projectPathInput.value.trim();

  if (path.length === 0) {
    setStatus("Waiting for project path", "Idle");
    return;
  }

  setStatus("Scanning server path", "Loading");

  try {
    setStatus("Analyzing with ts-morph", "Parsing");

    const response = await fetch("/api/project-structure", {
      body: JSON.stringify({ path }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error ?? "Failed to analyze project.");
    }

    totalFiles.textContent = String(result.stats.totalFiles);
    sourceFiles.textContent = String(result.stats.sourceFiles);
    totalSize.textContent = formatBytes(result.stats.totalBytes);
    treeOutput.replaceChildren(renderNode(result.root));
    setStatus("Project structure loaded", "Ready");
  } catch (error) {
    treeOutput.replaceChildren(renderError(error));
    setStatus("Unable to analyze path", "Error");
  }
});

parentButton?.addEventListener("click", () => {
  const parentPath = parentButton.dataset.path;

  if (parentPath) {
    loadDirectories(parentPath);
  }
});

async function loadProjectLocations() {
  try {
    const response = await fetch("/api/project-locations");
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error ?? "Unable to load shortcuts.");
    }

    shortcutList.replaceChildren(
      ...result.locations.map((location) => createShortcutButton(location)),
    );

    if (result.locations[0]) {
      setProjectPath(result.locations[0].path);
      await loadDirectories(result.locations[0].path);
    }
  } catch (error) {
    shortcutList.replaceChildren(renderInlineError(error));
  }
}

function createShortcutButton(location) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = location.label;
  button.addEventListener("click", async () => {
    setProjectPath(location.path);
    await loadDirectories(location.path);
  });
  return button;
}

async function loadDirectories(path) {
  browserPath.textContent = path;
  directoryList.replaceChildren(createLoadingNode("Loading directories"));

  try {
    const response = await fetch("/api/directories?path=" + encodeURIComponent(path));
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error ?? "Unable to read directories.");
    }

    setProjectPath(result.path);
    parentButton.disabled = !result.parent;
    parentButton.dataset.path = result.parent ?? "";

    if (result.directories.length === 0) {
      directoryList.replaceChildren(createEmptyNode("No child directories found."));
      return;
    }

    directoryList.replaceChildren(
      ...result.directories.map((directory) => createDirectoryButton(directory)),
    );
  } catch (error) {
    directoryList.replaceChildren(renderInlineError(error));
  }
}

function createDirectoryButton(directory) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = directory.name;
  button.title = directory.path;
  button.addEventListener("click", async () => {
    setProjectPath(directory.path);
    await loadDirectories(directory.path);
  });
  return button;
}

function setProjectPath(path) {
  projectPathInput.value = path;
}

function renderNode(node) {
  if (node.type === "directory") {
    const details = document.createElement("details");
    details.open = node.path === "";

    const summary = document.createElement("summary");
    summary.textContent = node.name;
    summary.className = "tree-directory";
    details.append(summary);

    const group = document.createElement("div");
    group.className = "tree-group";
    for (const child of node.children ?? []) {
      group.append(renderNode(child));
    }
    details.append(group);
    return details;
  }

  const item = document.createElement("article");
  item.className = "tree-file";

  const name = document.createElement("strong");
  name.textContent = node.name;
  item.append(name);

  const meta = document.createElement("span");
  const detail = node.details;
  meta.textContent = detail
    ? [detail.language, detail.lines + " lines", detail.imports.length + " imports"].join(" · ")
    : "asset";
  item.append(meta);

  if (detail && (detail.declarations.length > 0 || detail.exports.length > 0)) {
    const facts = document.createElement("small");
    facts.textContent = [
      detail.declarations.length ? "declares " + detail.declarations.slice(0, 4).join(", ") : "",
      detail.exports.length ? "exports " + detail.exports.slice(0, 4).join(", ") : "",
    ].filter(Boolean).join(" · ");
    item.append(facts);
  }

  return item;
}

function renderError(error) {
  const node = document.createElement("p");
  node.className = "empty-state error-state";
  node.textContent = error instanceof Error ? error.message : "Failed to analyze project.";
  return node;
}

function renderInlineError(error) {
  const node = createEmptyNode(error instanceof Error ? error.message : "Unable to load directories.");
  node.classList.add("error-state");
  return node;
}

function createLoadingNode(message) {
  const node = createEmptyNode(message);
  node.classList.add("loading-state");
  return node;
}

function createEmptyNode(message) {
  const node = document.createElement("p");
  node.className = "empty-state compact";
  node.textContent = message;
  return node;
}

function setStatus(message, badgeText) {
  statusNode.textContent = message;
  badge.textContent = badgeText;
}

function formatBytes(bytes) {
  if (bytes < 1024) {
    return bytes + " B";
  }

  if (bytes < 1024 * 1024) {
    return Math.round(bytes / 1024) + " KB";
  }

  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}
`;

const styles = `
:root {
  background: #f4f7fb;
  color: #172033;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
}

a {
  color: inherit;
  text-decoration: none;
}

.page-shell {
  min-height: 100vh;
  background:
    linear-gradient(135deg, rgba(47, 128, 237, 0.08), rgba(43, 182, 115, 0.06) 52%, rgba(240, 180, 41, 0.08)),
    #f4f7fb;
}

.app-header {
  align-items: center;
  background: rgba(255, 255, 255, 0.86);
  border-bottom: 1px solid rgba(23, 32, 51, 0.1);
  display: flex;
  gap: 24px;
  justify-content: space-between;
  min-height: 72px;
  padding: 14px clamp(18px, 5vw, 72px);
  position: sticky;
  top: 0;
  z-index: 10;
}

.brand,
.header-nav,
.path-form {
  align-items: center;
  display: flex;
}

.brand {
  gap: 10px;
  min-width: 0;
}

.brand > span:last-child {
  display: grid;
  gap: 2px;
}

.brand small,
.summary-grid span,
.tree-file span,
.tree-file small {
  color: #64748b;
}

.brand-mark {
  background: #172033;
  border-radius: 8px;
  color: #ffffff;
  display: grid;
  flex: 0 0 auto;
  height: 36px;
  place-items: center;
  width: 36px;
}

.header-nav {
  gap: 8px;
}

.header-nav a {
  border: 1px solid rgba(23, 32, 51, 0.14);
  border-radius: 8px;
  font-weight: 700;
  min-height: 40px;
  padding: 9px 14px;
}

.workspace {
  display: grid;
  gap: 24px;
  margin: 0 auto;
  max-width: 1180px;
  padding: 52px clamp(18px, 5vw, 72px) 72px;
}

.intro {
  max-width: 760px;
}

.eyebrow,
.section-kicker {
  color: #246b55;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0;
  margin: 0 0 12px;
  text-transform: uppercase;
}

h1,
h2,
p {
  margin-top: 0;
}

h1 {
  color: #111827;
  font-size: clamp(2.7rem, 8vw, 5.8rem);
  line-height: 0.98;
  margin-bottom: 18px;
}

.lead {
  color: #40516c;
  font-size: 1.08rem;
  line-height: 1.7;
  margin-bottom: 0;
}

.tool-panel,
.structure-panel {
  background: #ffffff;
  border: 1px solid rgba(23, 32, 51, 0.1);
  border-radius: 8px;
  box-shadow: 0 20px 60px rgba(23, 32, 51, 0.1);
}

.tool-panel {
  display: grid;
  gap: 20px;
  padding: 20px;
}

.shortcut-row,
.path-form {
  gap: 14px;
  justify-content: space-between;
}

.shortcut-row {
  align-items: center;
  display: flex;
}

.shortcut-row > span {
  color: #40516c;
  flex: 0 0 auto;
  font-weight: 800;
}

.shortcut-list,
.directory-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.shortcut-list button,
.directory-list button,
.browser-heading button {
  border: 1px solid rgba(23, 32, 51, 0.14);
  border-radius: 8px;
  color: #172033;
  cursor: pointer;
  font: inherit;
  font-weight: 700;
  min-height: 36px;
  padding: 7px 12px;
}

.shortcut-list button,
.browser-heading button {
  background: #ffffff;
}

.directory-list button {
  background: #f7fafc;
}

.path-input {
  display: grid;
  flex: 1 1 auto;
  gap: 12px;
}

.path-input span {
  color: #40516c;
  font-weight: 800;
}

.path-input input {
  border: 1px solid rgba(23, 32, 51, 0.18);
  border-radius: 8px;
  color: #172033;
  font: inherit;
  min-height: 48px;
  padding: 0 14px;
  width: 100%;
}

.path-input input:focus {
  border-color: #2f80ed;
  outline: 3px solid rgba(47, 128, 237, 0.18);
}

.scan-button {
  background: #2f80ed;
  border: 0;
  border-radius: 8px;
  color: #ffffff;
  cursor: pointer;
  flex: 0 0 auto;
  font: inherit;
  font-weight: 800;
  min-height: 48px;
  padding: 0 20px;
}

.directory-browser {
  background: #f7fafc;
  border: 1px solid rgba(23, 32, 51, 0.08);
  border-radius: 8px;
  display: grid;
  gap: 12px;
  padding: 14px;
}

.browser-heading {
  align-items: center;
  display: flex;
  gap: 12px;
  justify-content: space-between;
}

.browser-heading strong {
  color: #40516c;
  min-width: 0;
  overflow-wrap: anywhere;
}

.browser-heading button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.status,
.badge {
  background: #eef6f2;
  border: 1px solid rgba(36, 107, 85, 0.16);
  border-radius: 8px;
  color: #246b55;
  font-weight: 800;
}

.status {
  min-width: 210px;
  padding: 14px 16px;
  text-align: center;
}

.summary-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(3, 1fr);
}

.summary-grid div {
  background: #f7fafc;
  border: 1px solid rgba(23, 32, 51, 0.08);
  border-radius: 8px;
  display: grid;
  gap: 6px;
  padding: 16px;
}

.summary-grid strong {
  font-size: clamp(1.6rem, 4vw, 2.8rem);
}

.structure-panel {
  overflow: hidden;
}

.panel-heading {
  align-items: center;
  border-bottom: 1px solid rgba(23, 32, 51, 0.1);
  display: flex;
  justify-content: space-between;
  padding: 20px;
}

.panel-heading h2 {
  font-size: 1.5rem;
  margin-bottom: 0;
}

.badge {
  padding: 8px 12px;
}

.tree-output {
  max-height: 62vh;
  overflow: auto;
  padding: 18px 20px 24px;
}

.empty-state {
  background: #f7fafc;
  border: 1px solid rgba(23, 32, 51, 0.08);
  border-radius: 8px;
  color: #64748b;
  margin: 0;
  padding: 18px;
}

.empty-state.compact {
  padding: 10px 12px;
}

.error-state {
  color: #b42318;
}

.loading-state {
  color: #40516c;
}

.tree-group {
  border-left: 1px solid rgba(23, 32, 51, 0.12);
  display: grid;
  gap: 8px;
  margin: 8px 0 8px 12px;
  padding-left: 14px;
}

.tree-directory {
  cursor: pointer;
  font-weight: 800;
  list-style-position: inside;
  min-height: 32px;
  padding: 6px 0;
}

.tree-file {
  background: #f8fbff;
  border: 1px solid rgba(23, 32, 51, 0.08);
  border-radius: 8px;
  display: grid;
  gap: 4px;
  padding: 12px 14px;
}

.tree-file strong,
.tree-file span,
.tree-file small {
  overflow-wrap: anywhere;
}

@media (max-width: 760px) {
  .app-header,
  .shortcut-row,
  .path-form {
    align-items: stretch;
    flex-direction: column;
  }

  .header-nav {
    width: 100%;
  }

  .header-nav a {
    flex: 1 1 0;
    text-align: center;
  }

  .status {
    min-width: 0;
  }

  .summary-grid {
    grid-template-columns: 1fr;
  }
}
`;
