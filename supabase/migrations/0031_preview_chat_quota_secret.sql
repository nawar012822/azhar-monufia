-- 0031: allow a branch-only preview secret for the assistant.
-- Preview and production continue to use identical shared daily counters and caps.
alter table repo.chat_quota_cfg add column if not exists preview_secret_hash text;
update repo.chat_quota_cfg set preview_secret_hash='383665ea426507e3e0ccfc04fae31e4d923a5c0e2145b6495572c7c9ae9649c5' where id=1;

create or replace function repo.chat_reserve(p_secret text,p_key text,p_tokens int,p_user_cap int,p_total_cap int,p_token_cap int)
returns text language plpgsql security definer set search_path=repo,public,extensions as $$
declare d date := (now() at time zone 'Africa/Cairo')::date; ok boolean; got int; res int := greatest(least(coalesce(p_tokens,0),20000),0);
begin
 select (encode(digest(coalesce(p_secret,''),'sha256'),'hex')=secret_hash or (preview_secret_hash is not null and encode(digest(coalesce(p_secret,''),'sha256'),'hex')=preview_secret_hash)) into ok from repo.chat_quota_cfg where id=1;
 if ok is not true then return 'denied'; end if;
 if p_user_cap<1 or p_total_cap<1 or p_token_cap<1 then return 'total'; end if;
 insert into repo.chat_usage(day,k,n) values(d,'*tokens',res) on conflict(day,k) do update set n=repo.chat_usage.n+res returning n into got;
 if got>p_token_cap then update repo.chat_usage set n=greatest(n-res,0) where day=d and k='*tokens'; return 'tokens'; end if;
 insert into repo.chat_usage(day,k,n) values(d,p_key,1) on conflict(day,k) do update set n=repo.chat_usage.n+1 returning n into got;
 if got>p_user_cap then update repo.chat_usage set n=greatest(n-1,0) where day=d and k=p_key; update repo.chat_usage set n=greatest(n-res,0) where day=d and k='*tokens'; return 'user'; end if;
 insert into repo.chat_usage(day,k,n) values(d,'*total',1) on conflict(day,k) do update set n=repo.chat_usage.n+1 returning n into got;
 if got>p_total_cap then update repo.chat_usage set n=greatest(n-1,0) where day=d and k='*total'; update repo.chat_usage set n=greatest(n-1,0) where day=d and k=p_key; update repo.chat_usage set n=greatest(n-res,0) where day=d and k='*tokens'; return 'total'; end if;
 return 'ok';
end $$;

create or replace function repo.chat_reserve_ip(p_secret text,p_key text,p_ip_key text,p_tokens int,p_user_cap int,p_total_cap int,p_token_cap int,p_ip_cap int)
returns text language plpgsql security definer set search_path=repo,public,extensions as $$
declare d date := (now() at time zone 'Africa/Cairo')::date; ok boolean; got int; r text;
begin
 select (encode(digest(coalesce(p_secret,''),'sha256'),'hex')=secret_hash or (preview_secret_hash is not null and encode(digest(coalesce(p_secret,''),'sha256'),'hex')=preview_secret_hash)) into ok from repo.chat_quota_cfg where id=1;
 if ok is not true then return 'denied'; end if;
 if p_ip_key is not null and p_ip_cap>=1 then
  insert into repo.chat_usage(day,k,n) values(d,'ip:'||p_ip_key,1) on conflict(day,k) do update set n=repo.chat_usage.n+1 returning n into got;
  if got>p_ip_cap then update repo.chat_usage set n=greatest(n-1,0) where day=d and k='ip:'||p_ip_key; return 'user'; end if;
 end if;
 r:=repo.chat_reserve(p_secret,p_key,p_tokens,p_user_cap,p_total_cap,p_token_cap);
 if r<>'ok' and p_ip_key is not null and p_ip_cap>=1 then update repo.chat_usage set n=greatest(n-1,0) where day=d and k='ip:'||p_ip_key; end if;
 return r;
end $$;

create or replace function repo.chat_settle(p_secret text,p_reserved int,p_used int)
returns int language plpgsql security definer set search_path=repo,public,extensions as $$
declare d date := (now() at time zone 'Africa/Cairo')::date; ok boolean; got int;
begin
 select (encode(digest(coalesce(p_secret,''),'sha256'),'hex')=secret_hash or (preview_secret_hash is not null and encode(digest(coalesce(p_secret,''),'sha256'),'hex')=preview_secret_hash)) into ok from repo.chat_quota_cfg where id=1;
 if ok is not true then return -1; end if;
 if coalesce(p_used,0)=coalesce(p_reserved,0) then return 0; end if;
 update repo.chat_usage set n=greatest(n+coalesce(p_used,0)-coalesce(p_reserved,0),0) where day=d and k='*tokens' returning n into got;
 return coalesce(got,0);
end $$;

revoke all on function repo.chat_reserve(text,text,int,int,int,int) from public;
revoke all on function repo.chat_reserve_ip(text,text,text,int,int,int,int,int) from public;
revoke all on function repo.chat_settle(text,int,int) from public;
grant execute on function repo.chat_reserve(text,text,int,int,int,int) to anon,authenticated;
grant execute on function repo.chat_reserve_ip(text,text,text,int,int,int,int,int) to anon,authenticated;
grant execute on function repo.chat_settle(text,int,int) to anon,authenticated;
