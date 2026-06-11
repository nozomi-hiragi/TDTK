import type {} from "./global.d.ts";
import { createApp } from "honox/server";
import { analyzeProjectDirectory } from "./project_structure.ts";

import * as renderer from "./routes/_renderer.tsx";
import * as index from "./routes/index.tsx";

const appCssUrl = new URL("./assets/app.css", import.meta.url);

const app = createApp({
  root: "/app/routes",
  RENDERER: {
    "/app/routes/_renderer.tsx": renderer,
  },
  ROUTES: {
    "/app/routes/index.tsx": index,
  },
  NOT_FOUND: {},
  ERROR: {},
  MIDDLEWARE: {},
});

app.get("/api", (c) => {
  return c.json({
    message: "Hello, world!",
    time: new Date().toISOString(),
  });
});

app.get("/node_modules/daisyui/daisyui.css", async () => {
  return new Response(await readDaisyUiCss(), {
    headers: { "content-type": "text/css; charset=utf-8" },
  });
});

app.get("/app/assets/app.css", async () => {
  return new Response(await Deno.readTextFile(appCssUrl), {
    headers: { "content-type": "text/css; charset=utf-8" },
  });
});

app.get("/api/project-locations", async (c) => {
  try {
    const cwd = Deno.cwd();
    const home = Deno.env.get("HOME");
    const locations = [
      { label: "Current repo", path: cwd },
      ...(home
        ? [
          { label: "Home", path: home },
          { label: "Documents", path: `${home}/Documents` },
          { label: "GitHub", path: `${home}/Documents/github` },
        ]
        : []),
    ];

    const existingLocations = [];
    const seen = new Set<string>();

    for (const location of locations) {
      if (seen.has(location.path)) {
        continue;
      }

      try {
        if ((await Deno.stat(location.path)).isDirectory) {
          existingLocations.push(location);
          seen.add(location.path);
        }
      } catch {
        // Ignore unavailable shortcut locations.
      }
    }

    return c.json({ locations: existingLocations });
  } catch (error) {
    return c.json(
      {
        error: error instanceof Error
          ? error.message
          : "Unable to load project locations",
      },
      400,
    );
  }
});

app.get("/api/directories", async (c) => {
  try {
    const path = c.req.query("path");

    if (!path) {
      return c.json({ error: "path query is required" }, 400);
    }

    const root = await Deno.realPath(path);
    const stat = await Deno.stat(root);

    if (!stat.isDirectory) {
      return c.json({ error: "path must be a directory" }, 400);
    }

    const directories = [];

    for await (const entry of Deno.readDir(root)) {
      if (!entry.isDirectory || entry.name.startsWith(".")) {
        continue;
      }

      directories.push({
        name: entry.name,
        path: `${root}/${entry.name}`,
      });
    }

    directories.sort((a, b) => a.name.localeCompare(b.name));

    const parent = root.includes("/")
      ? root.split("/").slice(0, -1).join("/") || "/"
      : null;

    return c.json({ directories, parent, path: root });
  } catch (error) {
    return c.json(
      {
        error: error instanceof Error ? error.message : "Unable to read path",
      },
      400,
    );
  }
});

app.post("/api/project-structure", async (c) => {
  try {
    const body = await c.req.json<{ path?: unknown }>();

    if (typeof body.path !== "string") {
      return c.json({ error: "path must be a string" }, 400);
    }

    return c.json(await analyzeProjectDirectory(body.path));
  } catch (error) {
    return c.json(
      {
        error: error instanceof Error ? error.message : "Invalid project path",
      },
      400,
    );
  }
});

async function readDaisyUiCss() {
  const resolver = (import.meta as unknown as {
    resolve?: (specifier: string) => string;
  }).resolve;

  if (resolver) {
    return await Deno.readTextFile(new URL(resolver("daisyui/daisyui.css")));
  }

  return await Deno.readTextFile(
    new URL("../node_modules/daisyui/daisyui.css", import.meta.url),
  );
}

export default app;
