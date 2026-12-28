-- Content entries for the editorial sections. Existing static content remains as a fallback.
-- Section roles control all writes; publishing and deletion require elevated roles.

create table if not exists repo.section_content (
  id uuid primary key default gen_random_uuid(),
  section_key text not null check (section_key in ('news','resources','dictionary')),
  org_id bigint not null references repo.orgs(id),
  title text not null check (length(trim(title)) between 1 and 500),
  summary text not null default '',
  category text not null default '',
  source_name text not null default '',
  source_url text not null default '',
  language text not null default 'ar',
  featured boolean not null default false,
  entry_data jsonb not null default '{}'::jsonb check (jsonb_typeof(entry_data)='object'),
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  published_at timestamptz,
  created_by uuid not null references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint section_content_source_url_http check (source_url = '' or source_url ~ '^https?://')
);

create index if not exists section_content_public_feed
  on repo.section_content (section_key, status, published_at desc, id desc);
create index if not exists section_content_scope
  on repo.section_content (org_id, section_key, status, updated_at desc);
create index if not exists section_content_owner
  on repo.section_content (created_by, updated_at desc);

create or replace function repo.section_content_before_write()
returns trigger
language plpgsql
security definer
set search_path = repo, public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is null then raise exception 'sign in first'; end if;
    if new.created_by <> auth.uid() then raise exception 'invalid creator'; end if;
    if new.status = 'published' and not repo.can_manage_section(new.section_key,new.org_id,'publisher') then
      raise exception 'publisher role required to publish';
    end if;
  else
    if new.section_key <> old.section_key or new.org_id <> old.org_id or new.created_by <> old.created_by then
      raise exception 'section, scope and creator cannot be changed';
    end if;
    if not repo.can_manage_section(old.section_key,old.org_id,'publisher') then
      if old.created_by <> auth.uid()
         or old.status not in ('draft','review')
         or new.status not in ('draft','review') then
        raise exception 'editors may only edit their own drafts';
      end if;
    end if;
    if new.status = 'published' and not repo.can_manage_section(new.section_key,new.org_id,'publisher') then
      raise exception 'publisher role required to publish';
    end if;
  end if;

  new.updated_at := now();
  new.updated_by := auth.uid();
  if new.status = 'published' then
    new.published_at := coalesce(new.published_at, now());
  elsif tg_op = 'UPDATE' and old.status = 'published' and new.status <> 'published' then
    new.published_at := null;
  end if;
  return new;
end
$$;

drop trigger if exists section_content_before_write on repo.section_content;
create trigger section_content_before_write
before insert or update on repo.section_content
for each row execute function repo.section_content_before_write();

alter table repo.section_content enable row level security;

drop policy if exists section_content_read on repo.section_content;
create policy section_content_read
on repo.section_content for select to anon, authenticated
using (
  status = 'published'
  or (
    auth.uid() is not null
    and (
      repo.can_manage_section(section_key,org_id,'editor')
      or created_by = auth.uid()
    )
  )
);

drop policy if exists section_content_insert on repo.section_content;
create policy section_content_insert
on repo.section_content for insert to authenticated
with check (
  created_by = auth.uid()
  and repo.can_manage_section(section_key,org_id,'editor')
  and (status <> 'published' or repo.can_manage_section(section_key,org_id,'publisher'))
);

drop policy if exists section_content_update on repo.section_content;
create policy section_content_update
on repo.section_content for update to authenticated
using (
  repo.can_manage_section(section_key,org_id,'publisher')
  or (
    created_by = auth.uid()
    and status in ('draft','review')
    and repo.can_manage_section(section_key,org_id,'editor')
  )
)
with check (
  repo.can_manage_section(section_key,org_id,'publisher')
  or (
    created_by = auth.uid()
    and status in ('draft','review')
    and repo.can_manage_section(section_key,org_id,'editor')
  )
);

drop policy if exists section_content_delete on repo.section_content;
create policy section_content_delete
on repo.section_content for delete to authenticated
using (repo.can_manage_section(section_key,org_id,'manager'));

grant select on repo.section_content to anon, authenticated;
grant insert, update, delete on repo.section_content to authenticated;
