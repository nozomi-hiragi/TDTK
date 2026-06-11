import { Project } from "ts-morph";

const SOURCE_FILE_PATTERN = /\.(?:c|m)?[jt]sx?$/i;
const IGNORED_DIRECTORIES = new Set([
  ".git",
  ".hg",
  ".svn",
  "node_modules",
  "vendor",
  "dist",
  "build",
  "coverage",
  ".deno",
  ".next",
  ".vite",
]);
const MAX_FILES = 500;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;

export type ProjectFile = {
  path: string;
  content: string;
};

export type ProjectStructureNode = {
  name: string;
  path: string;
  type: "directory" | "file";
  children?: ProjectStructureNode[];
  details?: {
    declarations: string[];
    exports: string[];
    imports: string[];
    language: string;
    lines: number;
  };
};

export type ProjectStructure = {
  root: ProjectStructureNode;
  stats: {
    totalFiles: number;
    sourceFiles: number;
    totalBytes: number;
  };
};

export async function analyzeProjectFiles(
  files: ProjectFile[],
): Promise<ProjectStructure> {
  const safeFiles = files
    .map((file) => ({
      content: file.content,
      path: normalizeRelativePath(file.path),
    }))
    .filter((file) => file.path.length > 0);

  if (safeFiles.length > MAX_FILES) {
    throw new Error(`Too many files selected. Limit is ${MAX_FILES}.`);
  }

  const totalBytes = safeFiles.reduce(
    (sum, file) => sum + new TextEncoder().encode(file.content).length,
    0,
  );

  if (totalBytes > MAX_TOTAL_BYTES) {
    throw new Error("Selected files are too large to analyze at once.");
  }

  const project = new Project({
    compilerOptions: {
      allowJs: true,
      jsx: 4,
    },
    useInMemoryFileSystem: true,
  });

  const root = createDirectoryNode("project-root", "");
  let sourceFiles = 0;

  for (const file of safeFiles) {
    const details = SOURCE_FILE_PATTERN.test(file.path)
      ? analyzeSourceFile(project, file)
      : undefined;

    if (details) {
      sourceFiles += 1;
    }

    insertFileNode(root, {
      details,
      name: file.path.split("/").at(-1) ?? file.path,
      path: file.path,
      type: "file",
    });
  }

  sortTree(root);

  return {
    root,
    stats: {
      sourceFiles,
      totalBytes,
      totalFiles: safeFiles.length,
    },
  };
}

export async function analyzeProjectDirectory(
  rootPath: string,
): Promise<ProjectStructure> {
  const root = await resolveProjectRoot(rootPath);
  const files: ProjectFile[] = [];
  let totalBytes = 0;

  for await (const file of walkProjectFiles(root)) {
    if (files.length >= MAX_FILES) {
      throw new Error(`Too many files found. Limit is ${MAX_FILES}.`);
    }

    const stat = await Deno.stat(file.absolutePath);
    totalBytes += stat.size;

    if (totalBytes > MAX_TOTAL_BYTES) {
      throw new Error("Project files are too large to analyze at once.");
    }

    files.push({
      content: await Deno.readTextFile(file.absolutePath),
      path: file.relativePath,
    });
  }

  return analyzeProjectFiles(files);
}

function analyzeSourceFile(
  project: Project,
  file: ProjectFile,
): NonNullable<ProjectStructureNode["details"]> {
  const sourceFile = project.createSourceFile(
    `/${file.path}`,
    file.content,
    { overwrite: true },
  );

  return {
    declarations: [
      ...sourceFile.getClasses().map((node) =>
        node.getName() ?? "anonymous class"
      ),
      ...sourceFile.getFunctions().map((node) =>
        node.getName() ?? "anonymous function"
      ),
      ...sourceFile.getInterfaces().map((node) => node.getName()),
      ...sourceFile.getTypeAliases().map((node) => node.getName()),
    ],
    exports: Array.from(sourceFile.getExportedDeclarations().keys()),
    imports: sourceFile.getImportDeclarations().map((node) =>
      node.getModuleSpecifierValue()
    ),
    language: file.path.split(".").at(-1)?.toLowerCase() ?? "text",
    lines: file.content.length === 0
      ? 0
      : file.content.split(/\r\n|\r|\n/).length,
  };
}

async function resolveProjectRoot(path: string): Promise<string> {
  const trimmedPath = path.trim();

  if (trimmedPath.length === 0) {
    throw new Error("Project path is required.");
  }

  const root = await Deno.realPath(trimmedPath);
  const info = await Deno.stat(root);

  if (!info.isDirectory) {
    throw new Error("Project path must be a directory.");
  }

  return root;
}

async function* walkProjectFiles(
  rootPath: string,
  currentPath = rootPath,
): AsyncGenerator<{ absolutePath: string; relativePath: string }> {
  for await (const entry of Deno.readDir(currentPath)) {
    if (entry.name.startsWith(".") && entry.name !== ".env") {
      continue;
    }

    const absolutePath = `${currentPath}/${entry.name}`;

    if (entry.isDirectory) {
      if (IGNORED_DIRECTORIES.has(entry.name)) {
        continue;
      }

      yield* walkProjectFiles(rootPath, absolutePath);
      continue;
    }

    if (!entry.isFile || !isReadableProjectFile(entry.name)) {
      continue;
    }

    yield {
      absolutePath,
      relativePath: absolutePath.slice(rootPath.length + 1),
    };
  }
}

function isReadableProjectFile(fileName: string): boolean {
  if (SOURCE_FILE_PATTERN.test(fileName)) {
    return true;
  }

  return /\.(?:json|md|txt|css|html|yml|yaml)$/i.test(fileName);
}

function insertFileNode(
  root: ProjectStructureNode,
  fileNode: ProjectStructureNode,
) {
  const parts = fileNode.path.split("/");
  let current = root;
  let currentPath = "";

  for (const part of parts.slice(0, -1)) {
    currentPath = currentPath ? `${currentPath}/${part}` : part;
    current.children ??= [];

    let directory = current.children.find((node) =>
      node.type === "directory" && node.name === part
    );

    if (!directory) {
      directory = createDirectoryNode(part, currentPath);
      current.children.push(directory);
    }

    current = directory;
  }

  current.children ??= [];
  current.children.push(fileNode);
}

function createDirectoryNode(name: string, path: string): ProjectStructureNode {
  return {
    children: [],
    name,
    path,
    type: "directory",
  };
}

function normalizeRelativePath(path: string): string {
  return path
    .replaceAll("\\", "/")
    .replace(/^\/+/, "")
    .split("/")
    .filter((part) => part.length > 0 && part !== "." && part !== "..")
    .join("/");
}

function sortTree(node: ProjectStructureNode) {
  node.children?.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === "directory" ? -1 : 1;
    }

    return a.name.localeCompare(b.name);
  });

  for (const child of node.children ?? []) {
    sortTree(child);
  }
}
