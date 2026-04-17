import { NextResponse } from 'next/server';
import * as fs from 'fs/promises';
import * as path from 'path';

// Define the root workspace
const WORKSPACE_ROOT = process.cwd();

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { filePath, codeBlock } = body;

    if (!filePath || typeof filePath !== 'string') {
      return NextResponse.json({ error: 'Valid filePath is required' }, { status: 400 });
    }

    if (typeof codeBlock !== 'string') {
      return NextResponse.json({ error: 'Valid codeBlock content is required' }, { status: 400 });
    }

    // Resolve the absolute path
    const absolutePath = path.resolve(WORKSPACE_ROOT, filePath);

    // SECURITY CHECK: Prevent Directory Traversal
    // Ensure the resolved path remains inside the WORKSPACE_ROOT
    if (absolutePath !== WORKSPACE_ROOT && !absolutePath.startsWith(WORKSPACE_ROOT + path.sep)) {
      console.warn(`[Security] Attempted directory traversal blocked: ${absolutePath}`);
      return NextResponse.json(
        { error: 'Access denied. Path is outside the workspace root.' },
        { status: 403 }
      );
    }

    // Ensure the directory exists before writing the file
    const dirPath = path.dirname(absolutePath);
    await fs.mkdir(dirPath, { recursive: true });

    // Perform the file overwrite
    await fs.writeFile(absolutePath, codeBlock, 'utf-8');

    console.log(`[FS] Successfully patched file: ${filePath}`);

    return NextResponse.json({
      success: true,
      message: `File ${filePath} successfully updated.`
    });

  } catch (error: any) {
    console.error('[FS] Patch API Error:', error);
    return NextResponse.json(
      { error: `Failed to patch file: ${error.message}` },
      { status: 500 }
    );
  }
}
