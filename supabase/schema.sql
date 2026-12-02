-- Execute este script uma única vez no SQL Editor do seu projeto Supabase (gratuito)
-- para ativar a sincronização em nuvem entre iOS, Android e desktop.
--
-- Próximo passo para escala multiusuário em produção:
-- Substituir workspace_key livre por autenticação (Supabase Auth) com coluna user_id/household_id
-- e políticas RLS filtrando por auth.uid().

create table if not exists public.finance_workspaces (
  workspace_key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Ativa Row Level Security
alter table public.finance_workspaces enable row level security;

-- Política para MVP (recomenda-se usar um código longo e secreto no workspace_key)
create policy "Permitir leitura e escrita por chave do workspace"
  on public.finance_workspaces
  for all
  using (true)
  with check (true);

-- Ativa atualização em tempo real (Realtime) entre dispositivos
alter publication supabase_realtime add table public.finance_workspaces;
