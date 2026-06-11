import { assertEquals } from "@std/assert";
import { handler } from "./main.ts";

Deno.test("returns html on /", async () => {
  const res = await handler(new Request("http://localhost/"));
  assertEquals(res.status, 200);
  assertEquals(res.headers.get("content-type")?.startsWith("text/html"), true);
  const body = await res.text();
  assertEquals(body.includes("Project file explorer"), true);
  assertEquals(body.includes("project-path"), true);
  assertEquals(body.includes("scan-button"), true);
  assertEquals(body.includes("directory-list"), true);
  assertEquals(body.includes("/app/client.ts"), true);
  assertEquals(body.includes("honox-island"), false);
  assertEquals(body.includes("<form"), false);
  assertEquals(body.includes("/assets/index.js"), false);
  assertEquals(body.includes(Deno.cwd()), false);
});

Deno.test("returns json on /api", async () => {
  const res = await handler(new Request("http://localhost/api"));
  assertEquals(res.status, 200);
  assertEquals(
    res.headers.get("content-type")?.startsWith("application/json"),
    true,
  );
  const data = await res.json();
  assertEquals(data.message, "Hello, world!");
  assertEquals(typeof data.time, "string");
});

Deno.test("serves installed daisyUI css", async () => {
  const res = await handler(
    new Request("http://localhost/node_modules/daisyui/daisyui.css"),
  );
  assertEquals(res.status, 200);
  assertEquals(res.headers.get("content-type"), "text/css; charset=utf-8");
  const body = await res.text();
  assertEquals(body.includes("daisyUI"), true);
});

Deno.test({
  name: "returns project location shortcuts",
  fn: async () => {
    const res = await handler(
      new Request("http://localhost/api/project-locations"),
    );
    assertEquals(res.status, 200);

    const data = await res.json();
    assertEquals(data.locations[0].label, "Current repo");
    assertEquals(typeof data.locations[0].path, "string");
  },
});

Deno.test({
  name: "returns child directories for a server path",
  fn: async () => {
    const res = await handler(
      new Request("http://localhost/api/directories?path=."),
    );
    assertEquals(res.status, 200);

    const data = await res.json();
    assertEquals(typeof data.path, "string");
    assertEquals(Array.isArray(data.directories), true);
  },
});

Deno.test({
  name: "returns project structure for a server path",
  fn: async () => {
    const res = await handler(
      new Request("http://localhost/api/project-structure", {
        body: JSON.stringify({
          path: ".",
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );

    assertEquals(res.status, 200);
    const data = await res.json();
    assertEquals(data.stats.totalFiles > 0, true);
    assertEquals(data.stats.sourceFiles > 0, true);
    const sourceFile = data.root.children.find((child: {
      name: string;
    }) => child.name === "main.ts");
    assertEquals(sourceFile.details.exports.includes("handler"), true);
  },
});
