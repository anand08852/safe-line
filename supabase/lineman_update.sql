-- सेफ़ लाइन: लाइनमैन स्क्रीन के लिए जोड़ (schema.sql के बाद, एक बार चलाएं)
create table substations (
  id uuid primary key default gen_random_uuid(),
  name text not null, subdivision text, division text, circle text, zone text, discom text
);
alter table substations enable row level security;
revoke insert, update, delete on substations from authenticated, anon;
create policy "substations read" on substations for select to authenticated using (true);

alter table profiles add column substation_id uuid references substations;  -- यूज़र का उपकेंद्र (एडमिन तय करता है)
alter table feeders  add column substation_id uuid references substations;

-- लाइनमैन अपनी permit की गतिविधि और "लौटाई गई" घटनाएं देख सके
create policy "audit own permits" on audit_log for select to authenticated
  using (can_see_permit((details->>'permit')::uuid));

-- साइन-अप पर फोन नंबर भी सहेजें
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into profiles(id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'phone');
  return new;
end $$;

-- उदाहरण उपकेंद्र (अपने असली नामों से बदलें)
insert into substations (name, subdivision, division, circle, zone, discom)
values ('JAHANGANJ','EDSD-II JAHANAGANJ','EDD-V AZAMGARH','EDC-II AZAMGARH','AZAMGARH','Purvanchal Vidyut Vitran Nigam Ltd. (PuVVNL)');
update feeders set substation_id = (select id from substations where name='JAHANGANJ' limit 1) where substation_id is null;
