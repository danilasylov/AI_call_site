-- Инициализация расширения для векторного поиска (RAG) в PostgreSQL
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Компании (Воркспейсы). 
-- Благодаря этому все ассистенты внутри одной компании "знают" корпоративную базу знаний.
CREATE TABLE workspaces (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    balance NUMERIC(10, 4) DEFAULT 0.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Пользователи (Связано с Supabase Auth)
CREATE TABLE users (
    id UUID PRIMARY KEY REFERENCES auth.users(id),
    workspace_id UUID REFERENCES workspaces(id),
    email TEXT NOT NULL,
    role TEXT DEFAULT 'owner',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. ИИ-Ассистенты
CREATE TABLE assistants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    system_prompt TEXT NOT NULL,
    voice_id TEXT DEFAULT 'alena', -- Идентификатор голоса в Яндекс SpeechKit
    webhook_url TEXT, -- URL для интеграций через Make.com / n8n
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Телефония (Voximplant)
CREATE TABLE phone_numbers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID REFERENCES workspaces(id),
    assistant_id UUID REFERENCES assistants(id), -- Какой бот снимает трубку
    phone_number TEXT NOT NULL UNIQUE,
    provider_id TEXT, -- ID номера во внешней системе
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. База Знаний Компании (RAG)
CREATE TABLE knowledge_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    storage_path TEXT NOT NULL, -- Путь к оригинальному PDF в Supabase Storage
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Векторные куски (chunks) документов для семантического поиска
CREATE TABLE document_chunks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID REFERENCES knowledge_documents(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    embedding vector(1536) -- Размерность вектора (зависит от модели эмбеддингов)
);

-- 6. Логи и Аналитика Звонков
CREATE TABLE calls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID REFERENCES workspaces(id),
    assistant_id UUID REFERENCES assistants(id),
    phone_number_id UUID REFERENCES phone_numbers(id),
    target_phone TEXT NOT NULL,
    status TEXT DEFAULT 'completed', -- 'in_progress', 'completed', 'failed', 'voicemail'
    duration_seconds INTEGER DEFAULT 0,
    cost NUMERIC(10, 4) DEFAULT 0.0,
    recording_url TEXT, -- Путь к mp3 записи в Supabase Storage
    transcript TEXT, -- Полный распечатанный диалог
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 7. Детализированный биллинг (История всех списаний)
CREATE TABLE billing_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID REFERENCES workspaces(id),
    amount NUMERIC(10, 4) NOT NULL, -- Отрицательное = списание минут, Положительное = пополнение картой
    type TEXT NOT NULL, -- 'call_charge', 'topup', 'subscription'
    description TEXT, -- Пример: 'Списание за 5 минут разговора (Звонок ID: ...)'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Дальше настраиваются PostgreSQL Policies (RLS - Row Level Security),
-- Чтобы юзер из одного workspace не мог прочитать баланс или послушать звонок чужого workspace.
