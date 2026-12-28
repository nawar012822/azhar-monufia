-- All editorial entries must be source-backed and have a non-empty summary/definition.
-- The new content table has no live entries at the time of this migration.
alter table repo.section_content
  alter column summary drop default,
  alter column source_name drop default,
  alter column source_url drop default;

alter table repo.section_content
  drop constraint if exists section_content_summary_required,
  drop constraint if exists section_content_source_name_required,
  drop constraint if exists section_content_source_url_required;

alter table repo.section_content
  add constraint section_content_summary_required check (length(trim(summary)) between 1 and 20000),
  add constraint section_content_source_name_required check (length(trim(source_name)) between 1 and 300),
  add constraint section_content_source_url_required check (source_url ~ '^https?://');
