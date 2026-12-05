-- =============================================================================
-- Team ZEROTH · HackBites 4.0 ([PROJECT_NAME])
-- Supabase Postgres Migration: workflows, graph_nodes, graph_edges
-- Run this script once in Supabase SQL Editor.
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Workflows Table
create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  scenario_prompt text not null,
  preset_key text,
  estimated_days_saved integer not null default 0,
  readiness_score integer not null default 0 check (readiness_score >= 0 and readiness_score <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Graph Nodes Table (aligned 1:1 with src/types/graph.ts -> GraphNode)
create table if not exists public.graph_nodes (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null references public.workflows(id) on delete cascade,
  node_key text not null,
  label text not null,
  description text not null,
  category text not null default 'Public Service',
  status text not null default 'locked' check (status in ('locked', 'ready', 'completed', 'blocked')),
  required_docs jsonb not null default '[]'::jsonb,
  est_days integer not null default 1 check (est_days >= 0),
  drafted_template text not null default '',
  is_recovery_node boolean not null default false,
  blocker_reason text,
  position_x double precision not null default 0,
  position_y double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workflow_id, node_key)
);

-- 3. Graph Edges Table (aligned 1:1 with src/types/graph.ts -> GraphEdge)
create table if not exists public.graph_edges (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null references public.workflows(id) on delete cascade,
  edge_key text not null,
  source_node_key text not null,
  target_node_key text not null,
  reason text not null default 'Prerequisite required',
  is_recovery_edge boolean not null default false,
  created_at timestamptz not null default now(),
  unique (workflow_id, source_node_key, target_node_key)
);

-- Indexes for fast workspace hydration
create index if not exists idx_graph_nodes_workflow_id on public.graph_nodes(workflow_id);
create index if not exists idx_graph_edges_workflow_id on public.graph_edges(workflow_id);

-- Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_workflows_updated_at on public.workflows;
create trigger trg_workflows_updated_at
  before update on public.workflows
  for each row execute function public.set_updated_at();

drop trigger if exists trg_graph_nodes_updated_at on public.graph_nodes;
create trigger trg_graph_nodes_updated_at
  before update on public.graph_nodes
  for each row execute function public.set_updated_at();

-- Hackathon RLS policies (public anon read/write for 24h demo; scope to auth.uid() post-hackathon)
alter table public.workflows enable row level security;
alter table public.graph_nodes enable row level security;
alter table public.graph_edges enable row level security;

drop policy if exists "hackathon_public_workflows_all" on public.workflows;
create policy "hackathon_public_workflows_all"
  on public.workflows for all using (true) with check (true);

drop policy if exists "hackathon_public_nodes_all" on public.graph_nodes;
create policy "hackathon_public_nodes_all"
  on public.graph_nodes for all using (true) with check (true);

drop policy if exists "hackathon_public_edges_all" on public.graph_edges;
create policy "hackathon_public_edges_all"
  on public.graph_edges for all using (true) with check (true);
