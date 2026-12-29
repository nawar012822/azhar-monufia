create or replace function repo.dashboard_stats()
returns jsonb
language sql
stable
set search_path to 'repo','public'
as $function$
  select jsonb_build_object(
    'total',
      (select count(*) from repo.items i
       where repo.has_permission('analytics.view', i.org_id)),
    'approved',
      (select count(*) from repo.items i
       where i.status='approved' and repo.has_permission('analytics.view', i.org_id)),
    'pending',
      (select count(*) from repo.items i
       where i.status='pending' and repo.has_permission('analytics.view', i.org_id)),
    'views',
      coalesce((
        select sum(s.views)
        from repo.item_stats s
        join repo.items i on i.id=s.item_id
        where repo.has_permission('analytics.view', i.org_id)
      ),0),
    'downloads',
      coalesce((
        select sum(s.downloads)
        from repo.item_stats s
        join repo.items i on i.id=s.item_id
        where repo.has_permission('analytics.view', i.org_id)
      ),0),
    'by_collection',
      coalesce((
        select jsonb_object_agg(c.name_ar, scoped.total)
        from (
          select i.collection_id,count(*) as total
          from repo.items i
          where repo.has_permission('analytics.view', i.org_id)
          group by i.collection_id
        ) scoped
        join repo.collections c on c.id=scoped.collection_id
      ),'{}'::jsonb),
    'top',
      coalesce((
        select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'views',t.views))
        from (
          select i.id,i.title,s.views
          from repo.items i
          join repo.item_stats s on s.item_id=i.id
          where repo.has_permission('analytics.view', i.org_id)
          order by s.views desc,i.id desc
          limit 5
        ) t
      ),'[]'::jsonb)
  )
$function$;
