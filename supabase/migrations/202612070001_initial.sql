-- VogueBlanc: apply through Supabase migrations or the SQL editor.
create extension if not exists pgcrypto;
create or replace function public.is_admin() returns boolean language sql stable set search_path = '' as $$
  select coalesce(auth.jwt()->'app_metadata'->>'role' = 'admin', false);
$$;
create table public.events (
  id uuid primary key default gen_random_uuid(), title text not null check (length(trim(title)) between 1 and 200),
  city text not null check (length(city) between 1 and 200), venue text not null check (length(venue) between 1 and 200),
  category text not null check (category in ('Runway','Exhibition','Pop-up')), starts_at timestamptz not null,
  description text not null check(length(description) <= 2000), dress_code text not null check(length(dress_code) <= 200),
  capacity integer not null check(capacity between 1 and 100000), image text not null default '/images/studio.jpg' check(image ~ '^(https://|/images/)'),
  published boolean not null default false, demo boolean not null default false, created_at timestamptz not null default now()
);
create table public.reservations (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  event_id uuid not null references public.events on delete restrict,
  status text not null default 'active' check(status in ('active','cancelled')), created_at timestamptz not null default now()
);
create unique index one_active_reservation on public.reservations(user_id,event_id) where status='active';
create index reservation_event_status on public.reservations(event_id,status);
create table public.garments (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  name text not null check(length(trim(name)) between 1 and 80), category text not null check(category in ('Top','Bottom','Outerwear','Footwear','Accessory')),
  color text not null default '#808080' check(color ~ '^#[0-9a-fA-F]{6}$'),
  object_path text not null unique check(object_path ~ '^[0-9a-f-]+/[0-9a-f-]+/original\.(jpg|png|webp)$'),
  cutout_path text, thumbnail_path text, status text not null default 'queued' check(status in ('queued','processing','ready','failed')),
  attempts integer not null default 0, locked_at timestamptz, error text, created_at timestamptz not null default now(),
  check(split_part(object_path,'/',1)=user_id::text and split_part(object_path,'/',2)=id::text)
);
create index garment_owner on public.garments(user_id);
create index garment_queue on public.garments(status,created_at);
create table public.outfits (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 50), event_id uuid references public.events on delete set null,
  scene jsonb not null check(jsonb_typeof(scene)='object' and scene->>'version'='1' and jsonb_typeof(scene->'items')='array' and jsonb_array_length(scene->'items') <= 30),
  updated_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index outfit_owner on public.outfits(user_id);
create table public.lookbooks (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 50), handle text not null default '' check(length(handle) <= 40),
  image_path text not null unique check(image_path ~ '^[0-9a-f-]+/[0-9a-f-]+\.png$' and split_part(image_path,'/',1)=user_id::text), created_at timestamptz not null default now()
);
create index lookbook_owner on public.lookbooks(user_id);
alter table public.events enable row level security;
alter table public.reservations enable row level security;
alter table public.garments enable row level security;
alter table public.outfits enable row level security;
alter table public.lookbooks enable row level security;
create policy events_read on public.events for select using (published or public.is_admin());
create policy events_admin on public.events for all to authenticated using (public.is_admin()) with check(public.is_admin());
create policy reservation_owner on public.reservations for select to authenticated using(user_id=auth.uid());
create policy garment_owner on public.garments for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy outfit_owner on public.outfits for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy lookbook_read on public.lookbooks for select using(true);
create policy lookbook_create on public.lookbooks for insert to authenticated with check(user_id=auth.uid());
create policy lookbook_delete on public.lookbooks for delete to authenticated using(user_id=auth.uid() or public.is_admin());
revoke all on public.events,public.reservations,public.garments,public.outfits,public.lookbooks from anon, authenticated;
grant select on public.events,public.lookbooks to anon,authenticated;
grant insert,update,delete on public.events to authenticated;
grant select on public.reservations to authenticated;
grant select,delete on public.garments to authenticated;
grant insert(id,user_id,name,category,color,object_path) on public.garments to authenticated;
grant update(name,category,color) on public.garments to authenticated;
grant select,insert,delete on public.outfits to authenticated;
grant update(title,event_id,scene,updated_at) on public.outfits to authenticated;
grant insert,delete on public.lookbooks to authenticated;

create or replace function public.check_capacity() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.capacity < (select count(*) from public.reservations where event_id=new.id and status='active') then raise exception 'Capacity cannot be lower than existing reservations.'; end if;
  return new;
end;
$$;
create trigger protect_capacity before update of capacity on public.events for each row execute function public.check_capacity();
create or replace function public.limit_personal_collection() returns trigger language plpgsql security definer set search_path='' as $$
declare total integer;
begin
  perform 1 from auth.users where id=new.user_id for update;
  if tg_table_name='garments' then select count(*) into total from public.garments where user_id=new.user_id;
  elsif tg_table_name='outfits' then select count(*) into total from public.outfits where user_id=new.user_id and id<>new.id;
  else select count(*) into total from public.lookbooks where user_id=new.user_id; end if;
  if total>=100 then raise exception 'Collection limit reached (100 items). Remove an item before adding another.'; end if;
  return new;
end;
$$;
create trigger garment_quota before insert on public.garments for each row execute function public.limit_personal_collection();
create trigger outfit_quota before insert on public.outfits for each row execute function public.limit_personal_collection();
create trigger lookbook_quota before insert on public.lookbooks for each row execute function public.limit_personal_collection();

create or replace function public.get_events() returns table (
  id uuid,title text,city text,venue text,category text,starts_at timestamptz,description text,dress_code text,capacity integer,image text,published boolean,demo boolean,available integer
) language sql stable security definer set search_path='' as $$
  select e.id,e.title,e.city,e.venue,e.category,e.starts_at,e.description,e.dress_code,e.capacity,e.image,e.published,e.demo,
  greatest(0,e.capacity-(select count(*)::integer from public.reservations r where r.event_id=e.id and r.status='active'))
  from public.events e where (e.published and e.starts_at>now()) or public.is_admin()
  or exists(select 1 from public.reservations r where r.event_id=e.id and r.user_id=auth.uid() and r.status='active') order by e.starts_at;
$$;
create or replace function public.reserve_event(target_event uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare event_row public.events; reservation_id uuid; member uuid:=auth.uid();
begin
  if member is null then raise exception 'Please sign in to reserve a pass.'; end if;
  -- Lock in a fixed order: member then event. Requests for the same last seat serialize here.
  perform 1 from auth.users where id=member for update;
  select * into event_row from public.events where id=target_event for update;
  if not found or not event_row.published or event_row.demo then raise exception 'This event is not accepting reservations.'; end if;
  select id into reservation_id from public.reservations where user_id=member and event_id=target_event and status='active';
  if reservation_id is not null then return reservation_id; end if;
  if event_row.starts_at<=now() then raise exception 'Reservations have closed.'; end if;
  if (select count(*) from public.reservations where event_id=target_event and status='active') >= event_row.capacity then raise exception 'This event is sold out.'; end if;
  if (select count(*) from public.reservations r join public.events e on e.id=r.event_id where r.user_id=member and r.status='active' and e.starts_at>now())>=25 then raise exception 'You can hold up to 25 upcoming event reservations.'; end if;
  insert into public.reservations(user_id,event_id) values(member,target_event) returning id into reservation_id;
  return reservation_id;
end;
$$;
create or replace function public.cancel_reservation(target_reservation uuid) returns void language plpgsql security definer set search_path='' as $$
declare event uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  select event_id into event from public.reservations where id=target_reservation and user_id=auth.uid();
  if event is null then raise exception 'Reservation not found.'; end if;
  perform 1 from public.events where id=event for update;
  update public.reservations set status='cancelled' where id=target_reservation and user_id=auth.uid();
end;
$$;
create or replace function public.retry_garment(target_garment uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  update public.garments set status='queued',attempts=0,error=null,locked_at=null where id=target_garment and user_id=auth.uid() and status='failed';
  if not found then raise exception 'Only your failed uploads can be retried.'; end if;
end;
$$;
create or replace function public.claim_garment() returns setof public.garments language plpgsql security definer set search_path='' as $$
begin
  update public.garments set status='failed',error='Processing timed out. Please retry.' where status='processing' and locked_at<now()-interval '5 minutes' and attempts>=3;
  return query with job as (
    select id from public.garments where (status='queued' or (status='processing' and locked_at<now()-interval '5 minutes')) and attempts<3 order by created_at for update skip locked limit 1
  ) update public.garments g set status='processing',attempts=g.attempts+1,locked_at=now() from job where g.id=job.id returning g.*;
end;
$$;
revoke all on function public.get_events(),public.reserve_event(uuid),public.cancel_reservation(uuid),public.retry_garment(uuid),public.claim_garment(),public.check_capacity(),public.limit_personal_collection() from public,anon,authenticated;
grant execute on function public.get_events() to anon,authenticated;
grant execute on function public.reserve_event(uuid),public.cancel_reservation(uuid),public.retry_garment(uuid) to authenticated;
grant execute on function public.claim_garment() to service_role;
grant all on public.events,public.reservations,public.garments,public.outfits,public.lookbooks to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('wardrobe','wardrobe',false,10485760,array['image/jpeg','image/png','image/webp']),
  ('lookbooks','lookbooks',true,15728640,array['image/png'])
on conflict(id) do nothing;
create policy wardrobe_private_read on storage.objects for select to authenticated using(bucket_id='wardrobe' and (storage.foldername(name))[1]=auth.uid()::text);
create policy wardrobe_private_upload on storage.objects for insert to authenticated with check(bucket_id='wardrobe' and (storage.foldername(name))[1]=auth.uid()::text and name ~ '^[0-9a-f-]+/[0-9a-f-]+/original\.(jpg|png|webp)$');
create policy wardrobe_private_delete on storage.objects for delete to authenticated using(bucket_id='wardrobe' and (storage.foldername(name))[1]=auth.uid()::text);
create policy lookbook_upload on storage.objects for insert to authenticated with check(bucket_id='lookbooks' and (storage.foldername(name))[1]=auth.uid()::text and name ~ '^[0-9a-f-]+/[0-9a-f-]+\.png$');
create policy lookbook_owner_read on storage.objects for select to authenticated using(bucket_id='lookbooks' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
create policy lookbook_remove on storage.objects for delete to authenticated using(bucket_id='lookbooks' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
