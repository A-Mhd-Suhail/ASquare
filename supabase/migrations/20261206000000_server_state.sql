-- Server-side records that must outlive a single server instance (for hosting without a durable disk,
-- such as Vercel): usage and spending counts, parents' agreements, and the words read from uploaded books.
-- Only the server, using the service role key, may read or write this table. Browsers get no access.
-- Holds no question text, answers or recordings.
create table public.server_documents (
  namespace text not null check (char_length(namespace) between 1 and 64),
  key text not null check (char_length(key) between 1 and 200),
  doc jsonb not null check (pg_column_size(doc) < 8388608),
  -- Raised by one on every change. A write names the version it read, so two servers
  -- changing the same record at once cannot silently overwrite each other.
  version bigint not null default 1,
  size_bytes integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (namespace, key)
);

alter table public.server_documents enable row level security;
-- No policy is created on purpose: with row level security on, anon and authenticated users see nothing.
revoke all on public.server_documents from anon, authenticated;
-- The server's own role (service role key) is the only one that may use the table. Some projects do not grant it
-- new tables by default, so say it here; it changes nothing where it is already granted.
grant select, insert, update, delete on public.server_documents to service_role;
