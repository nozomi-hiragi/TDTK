import type { Context } from "hono";

export default function Home(c: Context) {
  return c.render(
    <main class="app-shell">
      <header class="navbar app-header">
        <div class="navbar-start">
          <a class="btn btn-ghost" href="/">
            <span class="badge badge-primary badge-lg">T</span>
            <span class="brand-title">
              <strong>TDTK</strong>
              <small class="brand-subtitle">
                Trace Dependency Tracking Kit
              </small>
            </span>
          </a>
        </div>
        <nav class="navbar-end app-nav" aria-label="Primary">
          <a class="btn btn-sm btn-ghost" href="#project-picker">Project</a>
          <a class="btn btn-sm btn-outline" href="/api">API</a>
        </nav>
      </header>

      <section class="workspace">
        <div class="intro">
          <div class="badge badge-success badge-outline">
            HONOX + ts-morph
          </div>
          <h1 class="hero-title">
            Project file explorer
          </h1>
          <p class="hero-copy">
            Pick a server-side project path and TDTK will explore files under
            that root without uploading file contents through the browser.
          </p>
        </div>

        <section
          id="project-picker"
          class="card tool-card bg-base-100"
        >
          <div class="card-body">
            <div class="shortcut-row">
              <span class="shortcut-label">Start from</span>
              <div id="shortcut-list" class="shortcut-list"></div>
            </div>

            <div class="path-form" id="project-form">
              <label class="path-control">
                <span class="path-label">Project root path</span>
                <input
                  class="input input-bordered"
                  id="project-path"
                  name="path"
                  placeholder="Select a project folder"
                  spellcheck={false}
                  type="text"
                />
              </label>
              <button
                class="btn btn-primary"
                id="scan-button"
                type="button"
              >
                Scan
              </button>
              <div
                class="alert alert-success status-alert"
                id="status"
                role="status"
              >
                <span>Waiting for project path</span>
              </div>
            </div>

            <div class="directory-browser rounded-box">
              <div class="browser-heading">
                <strong class="browser-path" id="browser-path">
                  Choose a shortcut to browse directories
                </strong>
                <button
                  class="btn btn-sm"
                  id="parent-button"
                  type="button"
                  disabled
                >
                  Parent
                </button>
              </div>
              <div id="directory-list" class="directory-list">
                <p class="alert compact-alert">No directory loaded.</p>
              </div>
            </div>

            <div class="stats project-stats bg-base-100">
              <div class="stat">
                <div class="stat-title">Total files</div>
                <div class="stat-value text-primary" id="total-files">0</div>
              </div>
              <div class="stat">
                <div class="stat-title">Source files</div>
                <div class="stat-value text-secondary" id="source-files">0</div>
              </div>
              <div class="stat">
                <div class="stat-title">Total size</div>
                <div class="stat-value text-accent" id="total-size">0 B</div>
              </div>
            </div>
          </div>
        </section>

        <section class="card structure-card bg-base-100">
          <div class="card-body">
            <div class="panel-heading">
              <div>
                <div class="badge badge-success badge-outline">
                  File structure
                </div>
                <h2 class="card-title">Project root</h2>
              </div>
              <span class="badge badge-lg" id="analysis-badge">Idle</span>
            </div>
            <div id="tree-output" class="structure-tree">
              <p class="alert">Enter a server path to render its file tree.</p>
            </div>
          </div>
        </section>
      </section>
    </main>,
    {
      title: "TDTK - Project file explorer",
      description:
        "TDTK uses HONOX and ts-morph to render project file structure from a selected folder.",
    },
  );
}
