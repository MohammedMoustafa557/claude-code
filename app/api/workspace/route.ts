import { NextResponse } from 'next/server';
import * as fs from 'fs/promises';
import * as path from 'path';

// Define the root workspace (usually the Next.js project root)
const WORKSPACE_ROOT = process.cwd();

// Directories to explicitly ignore to save tokens and prevent infinite loops
const IGNORE_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build']);

/**
 * Recursively builds a text representation of the directory tree.
 */
async function buildTree(dirPath: string, prefix: string = ''): Promise<string> {
  let treeText = '';

  try {
    const allEntries = await fs.readdir(dirPath, { withFileTypes: true });

    // Filter out ignored entries before processing
    const entries = allEntries.filter(entry => !IGNORE_DIRS.has(entry.name));

    // Sort entries: directories first, then alphabetically
    entries.sort((a, b) => {
      if (a.isDirectory() && !b.isDirectory()) return -1;
      if (!a.isDirectory() && b.isDirectory()) return 1;
      return a.name.localeCompare(b.name);
    });

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];

      const isLast = i === entries.length - 1;
      const connector = isLast ? '└── ' : '├── ';

      treeText += `${prefix}${connector}${entry.name}\n`;

      if (entry.isDirectory()) {
        const newPrefix = prefix + (isLast ? '    ' : '│   ');
        const childPath = path.join(dirPath, entry.name);
        treeText += await buildTree(childPath, newPrefix);
      }
    }
  } catch (error) {
    console.error(`Error reading directory ${dirPath}:`, error);
  }

  return treeText;
}

export async function GET() {
  try {
    const tree = await buildTree(WORKSPACE_ROOT);
    const projectName = path.basename(WORKSPACE_ROOT);

    const formattedTree = `${projectName}/\n${tree}`;

    return NextResponse.json({ tree: formattedTree });
  } catch (error) {
    console.error('Workspace API Error:', error);
    return NextResponse.json(
      { error: 'Failed to generate workspace tree' },
      { status: 500 }
    );
  }
}
