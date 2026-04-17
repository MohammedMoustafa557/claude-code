-- Supabase PostgreSQL Schema for AI Chat Application

-- 1. Create the `chats` table
CREATE TABLE IF NOT EXISTS chats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    title TEXT NOT NULL DEFAULT 'New Chat',
    user_id UUID, -- Optional: link to auth.users if you have authentication
    metadata JSONB DEFAULT '{}'::jsonb
);

-- 2. Create the `messages` table
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chat_id UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'data')),
    content TEXT NOT NULL,

    -- Superpower (The Thinking Vault): Store the AI's internal reasoning
    reasoning_content TEXT,

    -- Optional: store structured tool calls or tool results
    tool_calls JSONB,
    tool_results JSONB,

    -- To maintain message order
    sequence_number INTEGER NOT NULL,

    UNIQUE(chat_id, sequence_number)
);

-- Optional: Create an index for faster message retrieval by chat
CREATE INDEX idx_messages_chat_id ON messages(chat_id);
CREATE INDEX idx_messages_sequence ON messages(chat_id, sequence_number);

-- Optional: Add trigger to auto-update the 'updated_at' column in chats when a new message is added
CREATE OR REPLACE FUNCTION update_chat_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE chats SET updated_at = NOW() WHERE id = NEW.chat_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_chat_timestamp
AFTER INSERT ON messages
FOR EACH ROW
EXECUTE FUNCTION update_chat_timestamp();
