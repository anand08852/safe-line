-- सेफ़ लाइन: जेई और एडमिन स्क्रीन के लिए जोड़ (lineman_update.sql के बाद, एक बार चलाएं)
alter table profiles    add column if not exists active boolean not null default true;
alter table substations add column if not exists active boolean not null default true;
alter table feeders     add column if not exists active boolean not null default true;
alter table feeders     add column if not exists voltage text not null default '11KV';

-- एडमिन मास्टर डेटा बदल सके (फीडर की state सीधे नहीं, वह केवल permit/charge से बदलती है)
grant insert, update on substations to authenticated;
grant insert (name, area, substation_id, voltage) on feeders to authenticated;
grant update (name, area, substation_id, voltage, active) on feeders to authenticated;
create policy "substations admin insert" on substations for insert to authenticated with check (my_role()='admin');
create policy "substations admin update" on substations for update to authenticated using (my_role()='admin');
create policy "feeders admin insert" on feeders for insert to authenticated with check (my_role()='admin');
create policy "feeders admin update" on feeders for update to authenticated using (my_role()='admin');
