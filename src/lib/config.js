import { promises as fs } from "node:fs";
import path from "node:path";

const defaultConfig = {
  staleDays: 30
};

export async function loadConfig(projectRoot) {
  const configPath = path.join(projectRoot, ".diminutio.json");

  try {
    const raw = await fs.readFile(configPath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      ...defaultConfig,
      ...parsed
    };
  } catch (error) {
    if (error.code === "ENOENT") {
      return defaultConfig;
    }
    throw error;
  }
}
