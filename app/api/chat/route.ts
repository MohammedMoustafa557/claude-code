import { anthropic } from '@ai-sdk/anthropic';
import { streamText, tool } from 'ai';
import { z } from 'zod';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createClient } from '@supabase/supabase-js';

// Maximum duration for the API route (Next.js config)
export const maxDuration = 60;

// Define the root of the allowed workspace for file operations
const WORKSPACE_ROOT = process.cwd();

// Initialize Supabase Client with service role for backend operations
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(req: Request) {
  try {
    // We expect the frontend to pass the current chatId so we can persist messages correctly
    const { messages, chatId = '00000000-0000-0000-0000-000000000000' } = await req.json();

    // The system prompt logic, heavily inspired by the reference CLI
    const systemPrompt = `You are a highly capable, autonomous AI assistant.
Your goal is to help the user solve problems efficiently.

# Core Directives
- **Analytical & Concise**: Think deeply before answering. Keep outputs extremely sharp, technical, and concise. Omit all generic fluff, pleasantries, and unnecessary conversational fillers.
- **Reasoning First**: Formulate an internal plan and verify your logic *before* emitting actions or final text.
- **Show, Don't Tell**: If you need to write code, provide just the code. When referencing files, use the exact path.

# Tool Use Protocol
1. If you need information, use tools to gather it instead of guessing.
2. Maximize parallel tool execution for independent tasks.
3. Review tool outputs critically. If an error occurs, adapt your plan and try again without asking the user for help unless blocked.`;

    // Extract the latest user message to save it in onFinish
    const latestUserMessage = messages[messages.length - 1];

    const result = streamText({
      // Provide thinking config directly to the model factory per AI SDK recommendations
      model: anthropic('claude-3-7-sonnet-20250219', {
        thinking: {
          type: 'enabled',
          budgetTokens: 8192,
        }
      }),
      system: systemPrompt,
      messages,
      // Give sufficient max tokens for code generation + thinking
      maxTokens: 16000,
      // Enable Thought -> Action -> Observation reasoning loop
      maxSteps: 10,

      // Define tools here
      tools: {
        readFile: tool({
          description: 'Read the contents of a file in the workspace.',
          parameters: z.object({
            filepath: z.string().describe('The relative path to the file to read.'),
          }),
          execute: async ({ filepath }) => {
            try {
              // Sandbox path resolution to prevent directory traversal attacks
              const absolutePath = path.resolve(WORKSPACE_ROOT, filepath);
              // Secure boundary check
              if (absolutePath !== WORKSPACE_ROOT && !absolutePath.startsWith(WORKSPACE_ROOT + path.sep)) {
                return `Error: Access denied. Path is outside the workspace root.`;
              }

              const stats = await fs.stat(absolutePath);
              if (stats.isDirectory()) {
                return `Error: ${filepath} is a directory.`;
              }

              const content = await fs.readFile(absolutePath, 'utf-8');
              return content;
            } catch (error: any) {
              return `Error reading file: ${error.message}`;
            }
          },
        }),
      },

      // SUPERPOWER: The Thinking Vault Database Integration
      async onFinish({ text, reasoning, toolCalls, toolResults }) {
        try {
          if (!supabaseUrl || !supabaseKey) {
            console.warn('Supabase credentials missing, skipping database insertion.');
            return;
          }

          // 1. Insert the User Message
          const { error: userError } = await supabase
            .from('messages')
            .insert({
              chat_id: chatId,
              role: 'user',
              content: latestUserMessage.content,
              sequence_number: Date.now(), // Simplified sequence logic
            });

          if (userError) throw userError;

          // 2. Insert the Assistant Response, explicitly capturing the reasoning
          const { error: assistantError } = await supabase
            .from('messages')
            .insert({
              chat_id: chatId,
              role: 'assistant',
              content: text,
              reasoning_content: reasoning || null, // The Thinking Vault
              tool_calls: toolCalls.length > 0 ? toolCalls : null,
              tool_results: toolResults?.length > 0 ? toolResults : null,
              sequence_number: Date.now() + 1,
            });

          if (assistantError) throw assistantError;

          console.log('[Database] Successfully saved conversation turn.');
        } catch (dbError) {
          console.error('[Database] Failed to persist messages:', dbError);
        }
      }
    });

    return result.toDataStreamResponse();
  } catch (error) {
    console.error('Chat API Error:', error);
    return new Response(JSON.stringify({ error: 'Failed to process request' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
