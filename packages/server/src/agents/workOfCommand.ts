import type { WorkKind } from "@office/core";

/** Say nothing about the work: they stand in front of what is really done. */
const BEFORE_IT = new Set(["do", "then", "else", "sudo", "time", "npx", "bunx", "exec", "nohup", "env", "!", "(", "{", "&"]);
const SAYS_NOTHING = new Set(["cd", "pushd", "popd", "echo", "printf", "for", "while", "if", "fi", "done", "esac", "set", "export", "sleep", "true", "wait", "}", ")", "set-location", "write-output", "write-host"]);
const READS = new Set([
  "cat", "head", "tail", "less", "grep", "rg", "ag", "awk", "find", "fd", "ls", "tree", "wc", "sort", "uniq", "cut", "tr", "jq", "diff", "stat", "file", "which", "type", "du", "ps", "curl", "pwd", "xargs", "test", "[",
  "get-content", "get-childitem", "get-item", "get-process", "select-string", "select-object", "where-object", "sort-object", "measure-object", "format-table", "format-list", "test-path", "gc", "gci",
]);
const GIT_READS = new Set(["log", "diff", "status", "show", "blame", "grep", "branch", "ls-files", "rev-parse"]);
const TESTS = new Set(["vitest", "jest", "pytest", "mocha", "playwright", "cypress", "ctest", "phpunit", "rspec", "tsc", "eslint", "ruff", "mypy", "tap"]);
/** They run whatever they are told to. Then its name has to tell. */
const RUNS_SOMETHING = new Set(["npm", "pnpm", "yarn", "bun", "node", "deno", "py", "python", "python3", "cargo", "go", "dotnet", "swift", "gradle", "gradlew", "mvn", "make", "bash", "sh", "pwsh", "powershell", "ruby", "php"]);
const NAMED_LIKE_A_TEST = /(^|[^a-z])(tests?|specs?|checks?|lint|typecheck|e2e|bench(mark)?|smoke|verify|validate|shots?|screenshots?|pytest|vitest)([^a-z]|$)/i;
/** `> file`, but not `2>&1`, `> /dev/null` or the arrow of a function. */
const WRITES_A_FILE = /(^|[^0-9&=\->])>{1,2}\s*(?!\/dev\/null|\$null|&|=)["'\w./$~]/;

/** What a command line is for: finding something out, making something, or trying whether it works. Null when it says neither. */
export function workOfCommand(command: string): WorkKind | null {
  const kinds = new Set(partsOf(command).map(workOfPart));
  // Whoever builds first and then tests, is testing: the building is over.
  return (["test", "build", "research"] as const).find((kind) => kinds.has(kind)) ?? null;
}

/** What is written into a file or a script on the way counts as making something, whatever the words are. */
const partsOf = (command: string): string[] => {
  const [line = "", ...script] = command.split(/<<-?\s*["']?\w+["']?/);
  return script.length > 0 ? [...cut(line), "write"] : cut(line);
};
const cut = (line: string): string[] => line.split(/&&|\|\|?|;|\n/);

function workOfPart(part: string): WorkKind | null {
  const words = part.trim().split(/\s+/).filter(Boolean);
  while (words.length > 0 && (BEFORE_IT.has(words[0]!) || isSetting(words[0]!))) words.shift();
  if (words.length === 0) return null;
  const tool = words[0]!.replace(/^["'&]+|["']+$/g, "").split(/[\\/]/).at(-1)!.replace(/\.(exe|cmd|ps1|sh)$/i, "").toLowerCase();
  const rest = words.slice(1).join(" ");
  if (TESTS.has(tool)) return "test";
  if (RUNS_SOMETHING.has(tool)) return NAMED_LIKE_A_TEST.test(rest) ? "test" : "build";
  if (WRITES_A_FILE.test(part)) return "build";
  if (SAYS_NOTHING.has(tool)) return null;
  if (tool === "git") return GIT_READS.has(words[1] ?? "") ? "research" : "build";
  if (tool === "sed") return /(^|\s)-\w*i/.test(rest) ? "build" : "research";
  return READS.has(tool) ? "research" : NAMED_LIKE_A_TEST.test(tool) ? "test" : "build";
}

/** `NAME=value` in front of a command. */
const isSetting = (word: string): boolean => /^\$?\w+=/.test(word);
