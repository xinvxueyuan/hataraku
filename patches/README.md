# Dependency patches

## `@orpc/client@1.15.7`

Hermes (Expo SDK 58) rejects the rest-destructuring default in `createORPCClient`:

```ts
const procedureClient = async (...[input, options = {}]) => { ... };
```

`expo export` fails with `invalid destructuring target` while compiling the bundle to Hermes
bytecode. The patch rewrites that one line to the equivalent `(...args)` + `const [...] = args`
form; behavior is unchanged.

Remove this patch when `@orpc/client` ships the 2.0 client (its `procedureClient` already uses
`(...rest)`), or when Hermes accepts the original pattern.
