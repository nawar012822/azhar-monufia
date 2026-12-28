-- Record editorial attribution and a scoped immutable event history.
alter table repo.section_content
  add column if not exists published_by uuid references auth.users(id) on delete set null;

create table if not exists repo.section_content_events (
  id bigint generated always as identity primary key,
  content_id uuid not null,
  section_key text not null check (section_key in ('news','resources','dictionary')),
  org_id bigint not null,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('created','updated','submitted_for_review','published','unpublished','archived','deleted')),
  old_status text,
  new_status text,
  title text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists section_content_events_scope
  on repo.section_content_events (section_key,org_id,created_at desc);
create index if not exists section_content_events_content
  on repo.section_content_events (content_id,created_at desc);

alter table repo.section_content_events enable row level security;
drop policy if exists section_content_events_read on repo.section_content_events;
create policy section_content_events_read
on repo.section_content_events for select to authenticated
using (repo.can_manage_section(section_key,org_id,'editor'));

grant select on repo.section_content_events to authenticated;
revoke insert,update,delete on repo.section_content_events from anon,authenticated;

create or replace function repo.section_content_before_write()
returns trigger language plpgsql security definer
set search_path = repo, public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is null then raise exception 'sign in first'; end if;
    if new.created_by <> auth.uid() then raise exception 'invalid creator'; end if;
    if new.status = 'published' and not repo.can_manage_section(new.section_key,new.org_id,'publisher') then
      raise exception 'publisher role required to publish';
    end if;
    if new.status = 'published' then
      new.published_at := coalesce(new.published_at,now());
      new.published_by := auth.uid();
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
    if new.status = 'published' and old.status <> 'published' then
      new.published_at := now();
      new.published_by := auth.uid();
    elsif new.status = 'published' then
      new.published_at := coalesce(old.published_at,new.published_at,now());
      new.published_by := coalesce(old.published_by,new.published_by,auth.uid());
    else
      new.published_at := null;
      new.published_by := null;
    end if;
  end if;

  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end
$$;

create or replace function repo.log_section_content_event()
returns trigger
language plpgsql
security definer
set search_path = repo, public
as $$
declare
  row_data repo.section_content;
  event_name text;
  old_status_value text;
  new_status_value text;
  old_json jsonb;
  new_json jsonb;
begin
  if tg_op = 'DELETE' then
    row_data := old;
    event_name := 'deleted';
    old_status_value := old.status;
    new_status_value := null;
    old_json := jsonb_build_object('title',old.title,'summary',old.summary,'category',old.category,'source_name',old.source_name,'source_url',old.source_url,'entry_data',old.entry_data);
    new_json := null;
  elsif tg_op = 'INSERT' then
    row_data := new;
    event_name := case when new.status='published' then 'published' else 'created' end;
    old_status_value := null;
    new_status_value := new.status;
    old_json := null;
    new_json := jsonb_build_object('title',new.title,'summary',new.summary,'category',new.category,'source_name',new.source_name,'source_url',new.source_url,'entry_data',new.entry_data);
  else
    row_data := new;
    old_status_value := old.status;
    new_status_value := new.status;
    event_name := case
      when old.status <> 'published' and new.status='published' then 'published'
      when old.status='published' and new.status='archived' then 'archived'
      when old.status='published' and new.status<>'published' then 'unpublished'
      when old.status<>'review' and new.status='review' then 'submitted_for_review'
      when old.status is distinct from new.status then 'updated'
      else 'updated'
    end;
    old_json := jsonb_build_object('title',old.title,'summary',old.summary,'category',old.category,'source_name',old.source_name,'source_url',old.source_url,'entry_data',old.entry_data);
    new_json := jsonb_build_object('title',new.title,'summary',new.summary,'category',new.category,'source_name',new.source_name,'source_url',new.source_url,'entry_data',new.entry_data);
  end if;

  insert into repo.section_content_events(
    content_id,section_key,org_id,actor_id,event_type,old_status,new_status,title,old_data,new_data
  ) values (
    row_data.id,row_data.section_key,row_data.org_id,auth.uid(),event_name,
    old_status_value,new_status_value,row_data.title,old_json,new_json
  );

  if tg_op='DELETE' then return old; end if;
  return new;
end
$$;

drop trigger if exists section_content_audit_after on repo.section_content;
create trigger section_content_audit_after
after insert or update or delete on repo.section_content
for each row execute function repo.log_section_content_event();

revoke all on function repo.section_content_before_write() from public,anon,authenticated;
revoke all on function repo.log_section_content_event() from public,anon,authenticated;
