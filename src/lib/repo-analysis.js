import { promises as fs } from "node:fs";
import path from "node:path";

import { fileExists, listProjectFiles } from "./fs-utils.js";

const SOURCE_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);

export async function analyzeRepository(projectRoot) {
  const files = await listProjectFiles(projectRoot);
  const packageJson = await readJsonIfExists(path.join(projectRoot, "package.json"));
  const tsconfig = await readJsonIfExists(path.join(projectRoot, "tsconfig.json"));
  const lockfiles = await detectLockfiles(projectRoot);
  const sourceFiles = files.filter((file) => SOURCE_EXTENSIONS.has(path.extname(file).toLowerCase()));
  const productionSourceFiles = sourceFiles.filter((file) => !isNonProductionFile(file));
  const importSummary = await analyzeImports(projectRoot, productionSourceFiles);
  const workspacePatterns = getWorkspacePatterns(packageJson);
  const workspacePackages = await extractWorkspacePackages(projectRoot, workspacePatterns, files);

  return {
    projectRoot,
    fileCount: files.length,
    sampleFiles: files.slice(0, 20),
    packageManager: detectPackageManager(lockfiles),
    packageName: packageJson?.name ?? null,
    packageType: packageJson?.type ?? null,
    scripts: packageJson?.scripts ?? {},
    dependencies: {
      runtime: Object.keys(packageJson?.dependencies ?? {}).sort(),
      development: Object.keys(packageJson?.devDependencies ?? {}).sort()
    },
    typescript: {
      hasTsconfig: Boolean(tsconfig),
      compilerOptions: tsconfig?.compilerOptions ?? {},
      include: tsconfig?.include ?? [],
      exclude: tsconfig?.exclude ?? []
    },
    workspaces: {
      patterns: workspacePatterns,
      packageCount: workspacePackages.length,
      packages: workspacePackages
    },
    source: {
      fileCount: sourceFiles.length,
      productionFileCount: productionSourceFiles.length,
      nonProductionFileCount: sourceFiles.length - productionSourceFiles.length,
      typescriptFileCount: sourceFiles.filter((file) => [".ts", ".tsx"].includes(path.extname(file))).length,
      javascriptFileCount: sourceFiles.filter((file) => [".js", ".jsx", ".mjs", ".cjs"].includes(path.extname(file))).length,
      entryCandidates: productionSourceFiles
        .filter((file) => /(^|\/)(index|main|cli|app)\.[cm]?[jt]sx?$/.test(file))
        .slice(0, 10)
    },
    imports: importSummary
  };
}

async function analyzeImports(projectRoot, sourceFiles) {
  const externalImports = new Map();
  let relativeImportCount = 0;

  for (const relativeFile of sourceFiles) {
    const fullPath = path.join(projectRoot, relativeFile);
    const content = await fs.readFile(fullPath, "utf8");
    const matches = [
      ...content.matchAll(/\bimport\s+(?:[^"'`]+?\s+from\s+)?["'`]([^"'`]+)["'`]/g),
      ...content.matchAll(/\brequire\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
      ...content.matchAll(/\bimport\(\s*["'`]([^"'`]+)["'`]\s*\)/g),
      ...content.matchAll(/\bexport\s+[^"'`]*?\s+from\s+["'`]([^"'`]+)["'`]/g)
    ];

    for (const match of matches) {
      const specifier = match[1];
      if (specifier.startsWith(".") || specifier.startsWith("/")) {
        relativeImportCount += 1;
        continue;
      }

      const packageName = normalizePackageName(specifier);
      externalImports.set(packageName, (externalImports.get(packageName) ?? 0) + 1);
    }
  }

  return {
    analyzedFileCount: sourceFiles.length,
    externalPackages: [...externalImports.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      .map(([name, count]) => ({ name, count })),
    relativeImportCount
  };
}

function normalizePackageName(specifier) {
  if (specifier.startsWith("@")) {
    const [scope, name] = specifier.split("/");
    return name ? `${scope}/${name}` : specifier;
  }
  return specifier.split("/")[0];
}

function getWorkspacePatterns(packageJson) {
  return Array.isArray(packageJson?.workspaces)
    ? packageJson.workspaces
    : Array.isArray(packageJson?.workspaces?.packages)
      ? packageJson.workspaces.packages
      : [];
}

async function extractWorkspacePackages(projectRoot, workspacePatterns, files) {
  const packageFiles = files.filter((file) => file.endsWith("/package.json"));
  const workspacePackageFiles = packageFiles
    .filter((file) => workspacePatterns.some((pattern) => matchesWorkspacePattern(file, pattern)))
    .sort();

  const workspaceNames = new Set();
  const packages = [];

  for (const packageFile of workspacePackageFiles) {
    const fullPath = path.join(projectRoot, packageFile);
    const packageJson = await readJsonIfExists(fullPath);
    const packageDir = path.posix.dirname(packageFile);
    const packageSourceFiles = files.filter(
      (file) => file.startsWith(`${packageDir}/`) && SOURCE_EXTENSIONS.has(path.extname(file).toLowerCase())
    );
    const productionFiles = packageSourceFiles.filter((file) => !isNonProductionFile(file));
    const name = packageJson?.name ?? packageDir;
    workspaceNames.add(name);
    packages.push({
      path: packageFile,
      dir: packageDir,
      name,
      private: Boolean(packageJson?.private),
      scripts: Object.keys(packageJson?.scripts ?? {}).sort(),
      dependencies: {
        runtime: Object.keys(packageJson?.dependencies ?? {}).sort(),
        development: Object.keys(packageJson?.devDependencies ?? {}).sort()
      },
      source: {
        fileCount: packageSourceFiles.length,
        productionFileCount: productionFiles.length
      }
    });
  }

  for (const pkg of packages) {
    const workspaceDeps = pkg.dependencies.runtime.filter((dependency) => workspaceNames.has(dependency));
    pkg.dependencies.workspace = workspaceDeps;
  }

  return packages;
}

function matchesWorkspacePattern(file, pattern) {
  const normalizedPattern = pattern.replaceAll("\\", "/");
  if (!normalizedPattern.includes("*")) {
    return file === normalizedPattern || file.startsWith(`${normalizedPattern}/`);
  }

  const [prefix] = normalizedPattern.split("*", 1);
  return file.startsWith(prefix);
}

function detectPackageManager(lockfiles) {
  if (lockfiles.includes("pnpm-lock.yaml")) {
    return "pnpm";
  }
  if (lockfiles.includes("yarn.lock")) {
    return "yarn";
  }
  if (lockfiles.includes("package-lock.json")) {
    return "npm";
  }
  return null;
}

async function detectLockfiles(projectRoot) {
  const candidates = ["package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lockb", "bun.lock"];
  const found = [];
  for (const candidate of candidates) {
    if (await fileExists(path.join(projectRoot, candidate))) {
      found.push(candidate);
    }
  }
  return found;
}

async function readJsonIfExists(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

function isNonProductionFile(relativePath) {
  const normalized = relativePath.replaceAll("\\", "/").toLowerCase();
  const segments = normalized.split("/");
  const basename = segments.at(-1) ?? "";

  return (
    segments.includes("test") ||
    segments.includes("tests") ||
    segments.includes("__tests__") ||
    segments.includes("__mocks__") ||
    segments.includes("fixtures") ||
    segments.includes("fixture") ||
    basename.endsWith(".test.js") ||
    basename.endsWith(".test.jsx") ||
    basename.endsWith(".test.ts") ||
    basename.endsWith(".test.tsx") ||
    basename.endsWith(".spec.js") ||
    basename.endsWith(".spec.jsx") ||
    basename.endsWith(".spec.ts") ||
    basename.endsWith(".spec.tsx")
  );
}
