import app from "./app/server.ts";

export function handler(req: Request): Response | Promise<Response> {
  return app.fetch(req);
}

if (import.meta.main) {
  Deno.serve(handler);
}
