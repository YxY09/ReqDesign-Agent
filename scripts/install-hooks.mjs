import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const repo = git("rev-parse", "--show-toplevel");
if (resolve(repo) !== resolve(fileURLToPath(new URL("..", import.meta.url)))) {
  throw new Error("Run from the intended checkout");
}
const admin = git("rev-parse", "--absolute-git-dir");
if (/[*?\[\]]/.test(admin)) throw new Error("Cannot safely match this worktree path");
const folder = join(admin, "reqdesign-hooks").replaceAll("\\", "/");
const config = folder + "/config";
const key = "includeIf.gitdir:" + admin + ".path";
const active = resolve(git("rev-parse", "--git-path", "hooks"));
const installed = active === resolve(folder);
if (process.argv.includes("--remove")) {
  if (installed) git("config", "--local", "--fixed-value", "--unset-all", key, config);
  console.log("Disabled the ReqDesign pre-push check for this checkout.");
} else {
  if (!installed && (active !== resolve(git("rev-parse", "--git-common-dir"), "hooks") ||
      (existsSync(active) && readdirSync(active).some((name) => !name.endsWith(".sample"))))) {
    throw new Error("Existing hooks detected. Preserve them and integrate npm run verify manually.");
  }
  const source = join(repo, "scripts", "pre-push");
  mkdirSync(folder, { recursive: true });
  const target = join(folder, "pre-push");
  if (existsSync(target) && readFileSync(target, "utf8") !== readFileSync(source, "utf8")) {
    throw new Error("Review changes to the installed hook before replacing it");
  }
  copyFileSync(source, target);
  chmodSync(target, 0o755);
  if (!installed) {
    if (existsSync(config)) {
      if (git("config", "--file", config, "core.hooksPath") !== folder) throw new Error("Unexpected hook config");
    } else {
      writeFileSync(config, "[core]\n", { flag: "wx" });
      git("config", "--file", config, "core.hooksPath", folder);
    }
    git("config", "--local", "--add", key, config);
    if (resolve(git("rev-parse", "--git-path", "hooks")) !== resolve(folder)) {
      git("config", "--local", "--fixed-value", "--unset-all", key, config);
      throw new Error("Conditional hook configuration did not match this checkout");
    }
  }
  console.log("Active hook directory:", folder);
}
