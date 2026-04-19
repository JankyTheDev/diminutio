import { promises as fs } from "node:fs";
import path from "node:path";

const IGNORED_DIRECTORIES = new Set([".git", "node_modules", ".diminutio"]);

export async function ensureDirectory(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function writeFileIfChanged(filePath, contents) {
  await ensureDirectory(path.dirname(filePath));

  let previous = null;
  try {
    previous = await fs.readFile(filePath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  if (previous === contents) {
    return false;
  }

  await fs.writeFile(filePath, contents, "utf8");
  return true;
}

export async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function listProjectFiles(projectRoot) {
  const results = [];
  await walk(projectRoot, projectRoot, results);
  return results.sort();
}

async function walk(root, current, results) {
  const entries = await fs.readdir(current, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_DIRECTORIES.has(entry.name)) {
      continue;
    }

    const fullPath = path.join(current, entry.name);
    if (entry.isDirectory()) {
      await walk(root, fullPath, results);
      continue;
    }

    results.push(path.relative(root, fullPath).replaceAll("\\", "/"));
  }
}
