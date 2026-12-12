import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("pre-push checks the intended revision, blocks failures, and preserves existing hooks", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "reqdesign-hooks-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  // An enclosing Git hook can export its own GIT_DIR and index.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
  env.GIT_CONFIG_NOSYSTEM = "1";
  env.GIT_CONFIG_GLOBAL = join(cwd, "no-user-config");
  function run(command, args, success = true) {
    const result = spawnSync(command, args, { cwd, env, encoding: "utf8", timeout: 30000 });
    if (result.error) throw result.error;
    const log = result.stdout + result.stderr;
    assert.equal(result.status === 0, success, log);
    return log.trim();
  }
  const git = (...args) => run("git", args);
  git("init", "-q", "-b", "main");
  mkdirSync(join(cwd, "scripts"));
  for (const name of ["install-hooks.mjs", "pre-push"]) {
    copyFileSync(new URL("./" + name, import.meta.url), join(cwd, "scripts", name));
  }
  const manifest = { scripts: { verify: 'node -e "console.log(12345678);process.exit(1)"' } };
  writeFileSync(join(cwd, "package.json"), JSON.stringify(manifest));
  git("add", ".");
  git("-c", "user.email=fixture@example.org", "-c", "user.name=Fixture", "commit", "-qm", "fixture");
  const install = ["scripts/install-hooks.mjs"];
  const oldHook = join(cwd, ".git/hooks/pre-commit");
  writeFileSync(oldHook, "existing hook");
  assert.match(run(process.execPath, install, false), /Existing hooks/);
  rmSync(oldHook);
  run(process.execPath, install);
  run(process.execPath, install);
  const sha = git("rev-parse", "HEAD");
  const ref = "refs/heads/main";
  const args = ["hook", "run", "--to-stdin=.git/update", "pre-push", "--", "test", "unused"];
  const update = (id) => writeFileSync(join(cwd, ".git/update"), [ref, id, ref, "0".repeat(40)].join(" ") + "\n");
  update("1".repeat(40));
  assert.match(run("git", args, false), /exact commit/);
  update(sha);
  assert.match(run("git", args, false), /12345678/);
  writeFileSync(join(cwd, "draft.txt"), "work in progress");
  assert.match(run("git", args, false), /isolate pending/);
  run(process.execPath, [...install, "--remove"]);
  assert.doesNotMatch(git("rev-parse", "--git-path", "hooks"), /reqdesign-hooks\/pre-push|reqdesign-hooks$/);
});
