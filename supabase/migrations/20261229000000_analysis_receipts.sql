create table if not exists analysis_receipts (
  tx_hash text primary key,
  status text not null default 'pending' check (status in ('pending', 'done')),
  created_at timestamptz default now()
);

alter table analysis_receipts enable row level security;

grant select, insert, update, delete on public.analysis_receipts to service_role;