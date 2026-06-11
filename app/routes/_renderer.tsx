import type {} from "../global.d.ts";
import { jsxRenderer } from "hono/jsx-renderer";
import { Script } from "honox/server";

export default jsxRenderer(({ children, description, title }) => {
  const pageTitle = title ?? "TDTK";
  const pageDescription = description ??
    "Trace Dependency Tracking Kit for mapping, auditing, and explaining runtime dependencies.";

  return (
    <html lang="ja" data-theme="corporate">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="description" content={pageDescription} />
        <title>{pageTitle}</title>
        <Script src="/app/client.ts" prod={false} />
        <link
          href="/node_modules/daisyui/daisyui.css"
          rel="stylesheet"
          type="text/css"
        />
        <link href="/app/assets/app.css" rel="stylesheet" type="text/css" />
      </head>
      <body>{children}</body>
    </html>
  );
});
