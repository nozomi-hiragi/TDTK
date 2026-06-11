# TDTK

Trace Dependency Tracking Kit

## Development

This app uses Deno with a HONOX/Hono server entry and a HONOX client component
for the project explorer. Project scanning reads server-side paths, so the dev
and test tasks include read permission. The UI serves daisyUI from the
Deno-installed npm package.

```sh
deno task dev
```

Run tests with:

```sh
deno task test
```
