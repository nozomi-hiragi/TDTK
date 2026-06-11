import type {} from "../global.d.ts";
import { jsxRenderer } from "hono/jsx-renderer";

export default jsxRenderer(({ children, description, title }) => {
  const pageTitle = title ?? "TDTK";
  const pageDescription = description ??
    "Trace Dependency Tracking Kit for mapping, auditing, and explaining runtime dependencies.";

  return (
    <html lang="ja">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="description" content={pageDescription} />
        <title>{pageTitle}</title>
      </head>
      <body>{children}</body>
    </html>
  );
});
