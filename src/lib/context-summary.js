import { promises as fs } from "node:fs";

export async function readContextPayload(filePath, mode = "summary") {
  const content = await fs.readFile(filePath, "utf8");
  if (mode === "full") {
    return content;
  }

  const summary = extractQuickSummary(content);
  return summary || content;
}

export function extractQuickSummary(content) {
  const lines = content.split(/\r?\n/);
  const startIndex = lines.findIndex((line) => line.trim().toLowerCase() === "## quick summary");
  if (startIndex === -1) {
    return "";
  }

  const collected = [];
  for (let index = startIndex; index < lines.length; index += 1) {
    const line = lines[index];
    if (index > startIndex && /^##\s+/.test(line)) {
      break;
    }
    collected.push(line);
  }

  return collected.join("\n").trim();
}
