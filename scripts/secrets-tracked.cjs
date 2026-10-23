"use strict";

const { execFileSync } = require("node:child_process");
const os = require("node:os");
const { join } = require("node:path");
const { mkdirSync, readFileSync } = require("node:fs");

// Cursor's agent sandbox reports os.cpus().length === 0; secretlint uses that for p-map concurrency.
if (os.cpus().length === 0) {
  const parallel =
    typeof os.availableParallelism === "function"
      ? os.availableParallelism()
      : 4;
  os.cpus = () =>
    Array.from({ length: Math.max(1, parallel) }, () => ({
      model: "unknown",
      speed: 0,
      times: { user: 0, nice: 0, sys: 0, idle: 0, irq: 0 },
    }));
}

/**
 * Returns true when a tracked path should skip secretlint (see .secretlintignore).
 */
function isSecretlintIgnored(relativePath, ignoreLines) {
  for (const line of ignoreLines) {
    const pattern = line.trim();
    if (pattern.length === 0 || pattern.startsWith("#")) {
      continue;
    }
    if (pattern.endsWith("/")) {
      if (relativePath.startsWith(pattern)) {
        return true;
      }
    } else if (
      relativePath === pattern ||
      relativePath.startsWith(`${pattern}/`)
    ) {
      return true;
    }
  }
  return false;
}

async function main() {
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  }).trim();
  process.chdir(root);

  mkdirSync(join(root, ".tmp"), { recursive: true });
  process.env.TMPDIR = process.env.TMPDIR || join(root, ".tmp");

  const ignorePath = join(root, ".secretlintignore");
  const ignoreLines = readFileSync(ignorePath, "utf8").split("\n");

  const listed = execFileSync("git", ["ls-files", "-z"]);
  const files = listed
    .toString("utf8")
    .split("\0")
    .filter((file) => file.length > 0)
    .filter((file) => !isSecretlintIgnored(file, ignoreLines));

  if (files.length === 0) {
    process.exit(0);
  }

  const { createEngine } = await import("@secretlint/node");
  const engine = await createEngine({
    cwd: root,
    formatter: "stylish",
    color: false,
    terminalLink: false,
  });
  const result = await engine.executeOnFiles({
    filePathList: files.map((file) => join(root, file)),
  });

  if (result.output) {
    process.stdout.write(result.output);
  }

  process.exit(result.ok ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
