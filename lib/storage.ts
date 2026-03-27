import { promises as fs } from "fs";
import path from "path";
import { loadConfig } from "@/lib/config";
import { WorkspaceIndex } from "@/lib/types";

export async function ensureDir(targetPath: string) {
  await fs.mkdir(targetPath, { recursive: true });
}

export async function getStorageRoot() {
  const config = await loadConfig();
  const root = config.storagePaths?.root || ".local-data";
  const rootPath = path.isAbsolute(root) ? root : path.join(process.cwd(), root);
  await ensureDir(rootPath);
  return rootPath;
}

export async function getWorkspaceDir(workspace: string) {
  const root = await getStorageRoot();
  const safeWorkspace = sanitizeWorkspace(workspace);
  const workspacePath = path.join(root, "workspaces", safeWorkspace);
  await ensureDir(workspacePath);
  return workspacePath;
}

export async function getWorkspaceIndexPath(workspace: string) {
  return path.join(await getWorkspaceDir(workspace), "index.json");
}

export async function readWorkspaceIndex(workspace: string): Promise<WorkspaceIndex> {
  const indexPath = await getWorkspaceIndexPath(workspace);

  try {
    const raw = await fs.readFile(indexPath, "utf8");
    return JSON.parse(raw) as WorkspaceIndex;
  } catch {
    return {
      workspace: sanitizeWorkspace(workspace),
      documents: [],
      chunks: [],
      updatedAt: new Date().toISOString()
    };
  }
}

export async function writeWorkspaceIndex(workspace: string, index: WorkspaceIndex) {
  const indexPath = await getWorkspaceIndexPath(workspace);
  await fs.writeFile(
    indexPath,
    JSON.stringify(
      {
        ...index,
        workspace: sanitizeWorkspace(workspace),
        updatedAt: new Date().toISOString()
      },
      null,
      2
    ),
    "utf8"
  );
}

export async function writeUploadedFile(
  workspace: string,
  filename: string,
  content: Buffer
) {
  const workspacePath = await getWorkspaceDir(workspace);
  const uploadsPath = path.join(workspacePath, "uploads");
  await ensureDir(uploadsPath);

  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const filePath = path.join(uploadsPath, `${Date.now()}-${safeName}`);
  await fs.writeFile(filePath, content);
  return filePath;
}

function sanitizeWorkspace(workspace: string) {
  return workspace.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-") || "default";
}
