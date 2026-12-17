import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const sourceRoot = fileURLToPath(new URL("../src/", import.meta.url));
const serverOnlyStub = fileURLToPath(
  new URL("../node_modules/next/dist/compiled/server-only/empty.js", import.meta.url),
);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return nextResolve(pathToFileURL(serverOnlyStub).href, context);
    }

    if (specifier.startsWith("@/")) {
      const target = path.join(sourceRoot, `${specifier.slice(2)}.ts`);
      return nextResolve(pathToFileURL(target).href, context);
    }

    return nextResolve(specifier, context);
  },
});
