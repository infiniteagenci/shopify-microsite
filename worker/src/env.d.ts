// The shared browser client (src/utils/api.ts) is type-checked here too, because we import its types.
// Under DOM types `response.json()` is loosely typed; under Workers types it is `unknown`. This narrows it
// to the one property that file reads. The Worker itself never calls Response.json().
interface Response {
  json(): Promise<{ error?: string } | null>;
}
