-- सेफ़ लाइन: पुराना डेटाबेस साफ़ करें (सब permit, फीडर और लॉग मिट जाएंगे)।
-- इसके बाद schema.sql चलाएं। खाते (Authentication > Users) बने रहेंगे।
drop trigger if exists on_auth_user_created on auth.users;
drop table if exists sos_alerts, checkins, permit_crew, permits, feeders, audit_log, profiles cascade;
drop function if exists handle_new_user() cascade;
drop function if exists enforce_permit_flow() cascade;
drop function if exists sync_feeder() cascade;
drop function if exists charge_feeder(uuid) cascade;
drop function if exists crew_confirm() cascade;
drop function if exists touch_checkin() cascade;
drop function if exists checklist_gap(jsonb, jsonb) cascade;
drop function if exists can_see_permit(uuid) cascade;
drop function if exists is_crew(uuid) cascade;
drop function if exists my_role() cascade;
drop type if exists permit_status cascade;
drop type if exists feeder_state cascade;
drop type if exists app_role cascade;
