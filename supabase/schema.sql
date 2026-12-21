-- सेफ़ लाइन: Supabase स्कीमा। SQL Editor में एक बार चलाएं (पुराना साफ़ करना हो तो पहले reset.sql)।
create type app_role as enum ('lineman','je','sso','control_room','admin');
create type permit_status as enum ('requested','verify','shutdown','earthed','work','done','closed');
create type feeder_state as enum ('charged','shutdown','earthed','work');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '', phone text,
  role app_role not null default 'lineman'
);
create table feeders (
  id uuid primary key default gen_random_uuid(),
  name text not null, area text,
  state feeder_state not null default 'charged',
  updated_at timestamptz not null default now()
);
create table permits (
  id uuid primary key default gen_random_uuid(),
  feeder_id uuid not null references feeders,
  requested_by uuid not null default auth.uid() references profiles,
  status permit_status not null default 'requested',
  form jsonb not null default '{}',   -- उपकेंद्र, अवर अभियन्ता, कारण, वोल्टेज, लाइनमैन
  decl jsonb not null default '{}',   -- लाइनमैन की घोषणा (✓/✗ = y/n)
  ver  jsonb not null default '{}',   -- एस०एस०ओ० का सत्यापन
  sso  jsonb not null default '{}',   -- एस०एस०ओ० का नाम व मो०नं०
  sso_id uuid references profiles, shutdown_at timestamptz,
  tester_ok boolean not null default false, rod_ok boolean not null default false,
  earthing_photo_path text,
  work_started_at timestamptz, last_checkin_at timestamptz, closed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_open_permit on permits(feeder_id) where status <> 'closed';
create table permit_crew (
  permit_id uuid references permits on delete cascade,
  lineman_id uuid references profiles,
  safe_confirmed_at timestamptz,
  primary key (permit_id, lineman_id)
);
create table checkins (
  id bigint generated always as identity primary key,
  permit_id uuid not null references permits,
  lineman_id uuid not null default auth.uid() references profiles,
  lat double precision, lng double precision, created_at timestamptz not null default now()
);
create table sos_alerts (
  id bigint generated always as identity primary key,
  permit_id uuid not null references permits,
  lineman_id uuid not null default auth.uid() references profiles,
  lat double precision, lng double precision,
  created_at timestamptz not null default now(), resolved_at timestamptz
);
create table audit_log (
  id bigint generated always as identity primary key,
  actor uuid, action text, details jsonb, created_at timestamptz not null default now()
);

-- ---------- सहायक फ़ंक्शन ----------
create function my_role() returns app_role language sql stable security definer set search_path=public as
$$ select role from profiles where id = auth.uid() $$;

create function is_crew(pid uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from permits where id=pid and requested_by=auth.uid())
       or exists(select 1 from permit_crew where permit_id=pid and lineman_id=auth.uid()) $$;

create function can_see_permit(pid uuid) returns boolean language sql stable security definer set search_path=public as
$$ select my_role() in ('je','sso','control_room','admin') or is_crew(pid) $$;

-- चेकलिस्ट में पहला अधूरा/✗ प्रश्न (NULL = सब ठीक)
create function checklist_gap(col jsonb, decl jsonb) returns text language plpgsql immutable as $$
declare k text;
begin
  foreach k in array array['q4','q5','chain','rod','tester','belt','gloves','helmet','q7','q9','q10'] loop
    if coalesce(col->>k,'') <> 'y' then return k; end if;
  end loop;
  if coalesce(col->>'q8a','') not in ('y','n') then return 'q8a'; end if;
  if decl->>'q8a' = 'y' and coalesce(col->>'q8b','') <> 'y' then return 'q8b'; end if;
  return null;
end $$;

-- नया यूज़र आने पर profile बनाएं (भूमिका हमेशा lineman; बदलाव एडमिन करेगा)
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into profiles(id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ---------- सुरक्षा के नियम (डेटाबेस में, फ्रंटएंड बायपास नहीं कर सकता) ----------
create function enforce_permit_flow() returns trigger language plpgsql security definer set search_path=public as $$
declare r app_role := my_role(); g text; k text; f jsonb := new.form; crew boolean := is_crew(old.id);
begin
  if new.id<>old.id or new.feeder_id<>old.feeder_id or new.requested_by<>old.requested_by then
    raise exception 'Permit की मूल जानकारी बदली नहीं जा सकती'; end if;
  if new.sso_id is distinct from old.sso_id or new.shutdown_at is distinct from old.shutdown_at
     or new.work_started_at is distinct from old.work_started_at or new.closed_at is distinct from old.closed_at then
    raise exception 'समय और हस्ताक्षर सिस्टम खुद भरता है'; end if;
  if new.last_checkin_at is distinct from old.last_checkin_at and (old.status<>'work' or pg_trigger_depth()<2) then
    raise exception 'चेक-इन केवल काम के दौरान, चेक-इन बटन से दर्ज होगा'; end if;
  if (new.form is distinct from old.form or new.decl is distinct from old.decl)
     and not (old.status='requested' and r='lineman' and crew) then
    raise exception 'घोषणा केवल शुरुआती चरण में क्रू का लाइनमैन बदल सकता है'; end if;
  if (new.ver is distinct from old.ver or new.sso is distinct from old.sso)
     and not (old.status='verify' and r='sso') then
    raise exception 'सत्यापन केवल एस०एस०ओ० कर सकता है'; end if;
  if (new.tester_ok<>old.tester_ok or new.rod_ok<>old.rod_ok or new.earthing_photo_path is distinct from old.earthing_photo_path)
     and not (old.status='shutdown' and r='lineman' and crew) then
    raise exception 'अर्थिंग की जांच शटडाउन के बाद केवल लाइनमैन दर्ज कर सकता है'; end if;

  if new.status <> old.status then
    if old.status='requested' and new.status='verify' then
      if r<>'lineman' or not crew then raise exception 'केवल क्रू का लाइनमैन घोषणा जमा कर सकता है'; end if;
      foreach k in array array['sub','je','jeMob','reason','lm','lmMob'] loop
        if btrim(coalesce(f->>k,''))='' then raise exception 'फॉर्म अधूरा है: %', k; end if;
      end loop;
      if not (coalesce((f->>'v33')::boolean,false) or coalesce((f->>'v11')::boolean,false) or coalesce((f->>'lt')::boolean,false)) then
        raise exception 'कम से कम एक वोल्टेज स्तर चुनें'; end if;
      g := checklist_gap(new.decl, new.decl);
      if g is not null then raise exception 'घोषणा अधूरी या ✗ है: %', g; end if;
    elsif old.status='verify' and new.status='requested' then
      if r<>'sso' then raise exception 'केवल एस०एस०ओ० घोषणा लौटा सकता है'; end if;
      new.ver := '{}'; new.sso := '{}';
    elsif old.status='verify' and new.status='shutdown' then
      if r<>'sso' then raise exception 'केवल एस०एस०ओ० शटडाउन दे सकता है'; end if;
      if btrim(coalesce(new.sso->>'name',''))='' or btrim(coalesce(new.sso->>'mob',''))='' then
        raise exception 'एस०एस०ओ० का नाम और मो०नं० जरूरी है'; end if;
      g := checklist_gap(new.ver, new.decl);
      if g is not null then raise exception 'सत्यापन अधूरा या ✗ है: %', g; end if;
      new.shutdown_at := now(); new.sso_id := auth.uid();
    elsif old.status='shutdown' and new.status='earthed' then
      if r<>'lineman' or not crew then raise exception 'केवल क्रू का लाइनमैन अर्थिंग दर्ज कर सकता है'; end if;
      if not (new.tester_ok and new.rod_ok and new.earthing_photo_path is not null) then
        raise exception 'लाइन डेड जांच, अर्थिंग रॉड और अर्थिंग की फोटो जरूरी है'; end if;
    elsif old.status='earthed' and new.status='work' then
      if r<>'lineman' or not crew then raise exception 'केवल क्रू का लाइनमैन काम शुरू कर सकता है'; end if;
      new.work_started_at := now(); new.last_checkin_at := now();
    elsif old.status='work' and new.status='done' then
      if r<>'lineman' or not crew then raise exception 'केवल क्रू का लाइनमैन काम पूरा कर सकता है'; end if;
    elsif old.status='done' and new.status='closed' then
      if r<>'lineman' or not crew then raise exception 'केवल क्रू का लाइनमैन permit बंद कर सकता है'; end if;
      if exists(select 1 from permit_crew where permit_id=old.id and safe_confirmed_at is null) then
        raise exception 'सभी लाइनमैन की सुरक्षित होने की पुष्टि जरूरी है'; end if;
      new.closed_at := now();
    else
      raise exception 'यह चरण-परिवर्तन मना है';
    end if;
  end if;
  return new;
end $$;
create trigger permit_flow before update on permits for each row execute function enforce_permit_flow();

-- permit का चरण बदलते ही फीडर की स्थिति अपने आप बदले + ऑडिट लॉग
create function sync_feeder() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='INSERT' then
    insert into audit_log(actor,action,details) values (auth.uid(),'permit_requested',jsonb_build_object('permit',new.id,'feeder',new.feeder_id));
  elsif new.status <> old.status then
    update feeders set updated_at=now(), state = case new.status
      when 'shutdown' then 'shutdown'::feeder_state when 'earthed' then 'earthed'::feeder_state
      when 'work' then 'work'::feeder_state when 'done' then 'shutdown'::feeder_state
      when 'closed' then 'shutdown'::feeder_state else state end
      where id = new.feeder_id;
    insert into audit_log(actor,action,details) values (auth.uid(),'permit_'||case when old.status='verify' and new.status='requested' then 'returned' else new.status::text end,jsonb_build_object('permit',new.id,'feeder',new.feeder_id));
  end if;
  return new;
end $$;
create trigger permit_sync after insert or update on permits for each row execute function sync_feeder();

-- फीडर चार्ज: केवल कंट्रोल रूम, और केवल जब कोई permit खुला न हो
create function charge_feeder(fid uuid) returns void language plpgsql security definer set search_path=public as $$
begin
  if my_role() not in ('control_room','admin') then raise exception 'फीडर केवल कंट्रोल रूम चार्ज कर सकता है'; end if;
  if exists(select 1 from permits where feeder_id=fid and status<>'closed') then
    raise exception 'इस फीडर पर permit खुला है, चार्ज करना मना है'; end if;
  update feeders set state='charged', updated_at=now() where id=fid;
  insert into audit_log(actor,action,details) values (auth.uid(),'feeder_charged',jsonb_build_object('feeder',fid));
end $$;

-- हर लाइनमैन अपनी "सुरक्षित हूं" पुष्टि खुद देता है, समय सर्वर भरता है
create function crew_confirm() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.lineman_id<>old.lineman_id or new.permit_id<>old.permit_id then raise exception 'बदलाव मना है'; end if;
  if new.lineman_id<>auth.uid() then raise exception 'अपनी पुष्टि आप ही दे सकते हैं'; end if;
  if not exists(select 1 from permits where id=new.permit_id and status='done') then
    raise exception 'अभी सुरक्षित होने की पुष्टि का चरण नहीं है'; end if;
  new.safe_confirmed_at := now(); return new;
end $$;
create trigger crew_confirm_t before update on permit_crew for each row execute function crew_confirm();

create function touch_checkin() returns trigger language plpgsql security definer set search_path=public as $$
begin update permits set last_checkin_at=now() where id=new.permit_id; return new; end $$;
create trigger checkin_t after insert on checkins for each row execute function touch_checkin();

-- ---------- RLS ----------
alter table profiles enable row level security;
alter table feeders enable row level security;
alter table permits enable row level security;
alter table permit_crew enable row level security;
alter table checkins enable row level security;
alter table sos_alerts enable row level security;
alter table audit_log enable row level security;

revoke insert, update, delete on feeders, audit_log from authenticated, anon;
revoke update on profiles from authenticated, anon;
grant update (full_name, phone) on profiles to authenticated;   -- भूमिका यूज़र खुद नहीं बदल सकता

create policy "profiles read" on profiles for select to authenticated using (true);
create policy "profiles update own" on profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy "feeders read" on feeders for select to authenticated using (true);
-- requested_by सीधे जांचना जरूरी है: INSERT ... RETURNING में फ़ंक्शन अभी डाली गई नई पंक्ति नहीं देख पाता
create policy "permits read" on permits for select to authenticated using (requested_by = auth.uid() or can_see_permit(id));
create policy "permits insert" on permits for insert to authenticated
  with check (my_role()='lineman' and requested_by=auth.uid() and status='requested');
create policy "permits update" on permits for update to authenticated using (can_see_permit(id)) with check (can_see_permit(id));
create policy "crew read" on permit_crew for select to authenticated using (can_see_permit(permit_id));
create policy "crew insert" on permit_crew for insert to authenticated
  with check (exists(select 1 from permits where id=permit_id and requested_by=auth.uid() and status='requested'));
create policy "crew confirm" on permit_crew for update to authenticated using (lineman_id=auth.uid());
create policy "checkins read" on checkins for select to authenticated using (can_see_permit(permit_id));
create policy "checkins insert" on checkins for insert to authenticated
  with check (lineman_id=auth.uid() and my_role()='lineman' and is_crew(permit_id)
              and exists(select 1 from permits where id=permit_id and status='work'));
create policy "sos read" on sos_alerts for select to authenticated using (can_see_permit(permit_id));
create policy "sos insert" on sos_alerts for insert to authenticated
  with check (lineman_id=auth.uid() and my_role()='lineman' and is_crew(permit_id));
create policy "sos resolve" on sos_alerts for update to authenticated using (my_role() in ('je','sso','control_room','admin'));
create policy "audit read" on audit_log for select to authenticated using (my_role() in ('je','sso','control_room','admin'));

-- ---------- फोटो स्टोरेज (निजी bucket) ----------
insert into storage.buckets (id, name, public) values ('earthing-photos','earthing-photos',false) on conflict do nothing;
create policy "photo upload" on storage.objects for insert to authenticated
  with check (bucket_id='earthing-photos' and my_role()='lineman' and is_crew(((storage.foldername(name))[1])::uuid));
create policy "photo view" on storage.objects for select to authenticated
  using (bucket_id='earthing-photos' and can_see_permit(((storage.foldername(name))[1])::uuid));

-- ---------- Realtime ----------
alter publication supabase_realtime add table feeders, permits, permit_crew, sos_alerts;

-- ---------- शुरुआती फीडर (अपने असली फीडर से बदलें) ----------
insert into feeders (name, area) values ('11 केवी फीडर-A','नगर वितरण'),('11 केवी फीडर-B','कृषि'),('11 केवी फीडर-C','औद्योगिक');
