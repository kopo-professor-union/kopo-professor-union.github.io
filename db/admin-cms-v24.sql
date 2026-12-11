begin;
alter table public.union_posts add column if not exists body_html text check(length(body_html)<=200000), add column if not exists deleted_at timestamptz, add column if not exists purging boolean not null default false;
alter table public.union_files add column if not exists is_pending boolean not null default false, add column if not exists deleted_at timestamptz;
alter policy posts_read on public.union_posts using (public.union_role()='admin' or (deleted_at is null and published and (visibility='public' or public.union_role()='member')));
alter policy files_read on public.union_files using (public.union_role()='admin' or (not is_pending and deleted_at is null and exists(select 1 from public.union_posts p where p.id=union_files.post_id)));
alter policy union_storage_read on storage.objects using (bucket_id='union-files' and (public.union_role()='admin' or exists(select 1 from public.union_files f where f.path=objects.name and not f.is_pending and f.deleted_at is null)));
create index if not exists union_posts_admin_status_idx on public.union_posts(deleted_at,created_at desc);
create index if not exists union_files_post_idx on public.union_files(post_id);
grant update on public.union_files to authenticated;
create policy files_admin_update on public.union_files for update to authenticated using(public.union_role()='admin') with check(public.union_role()='admin');
create or replace function public.union_save_post_v24(p_id uuid,p_expected timestamptz,p_title text,p_body text,p_html text,p_board text,p_publish boolean,p_activate uuid[],p_remove uuid[])
returns timestamptz language plpgsql security invoker set search_path='' as $$
declare stamp timestamptz:=clock_timestamp();
begin
 if public.union_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
 if exists(select 1 from unnest(coalesce(p_activate,array[]::uuid[])||coalesce(p_remove,array[]::uuid[])) x where not exists(select 1 from public.union_files f where f.id=x and f.post_id=p_id)) then raise exception 'invalid attachment'; end if;
 update public.union_posts set title=p_title,body=p_body,body_html=p_html,board=p_board,visibility=case when p_board in ('notice','issue','news') then 'public' else 'members' end,published=p_publish,updated_at=stamp where id=p_id and deleted_at is null and updated_at=p_expected;
 if not found then raise exception 'post changed'; end if;
 update public.union_files set is_pending=false where post_id=p_id and id=any(coalesce(p_activate,array[]::uuid[])) and deleted_at is null;
 update public.union_files set deleted_at=stamp where post_id=p_id and id=any(coalesce(p_remove,array[]::uuid[]));
 return stamp;
end $$;
revoke all on function public.union_save_post_v24(uuid,timestamptz,text,text,text,text,boolean,uuid[],uuid[]) from public,anon;
grant execute on function public.union_save_post_v24(uuid,timestamptz,text,text,text,text,boolean,uuid[],uuid[]) to authenticated;
commit;
