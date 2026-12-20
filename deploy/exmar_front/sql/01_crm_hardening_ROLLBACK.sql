-- Retour arrière de 01_crm_hardening.sql (rétablit l'état du 2026-12-20)
do $$ declare t record; begin
  for t in select tablename from pg_policies where schemaname='public' and policyname='crm_members_only' loop
    execute format('drop policy crm_members_only on public.%I', t.tablename);
  end loop; end $$;
drop policy if exists crm_members_only on storage.objects;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare v_role public.user_role;
begin
  if not exists (select 1 from public.profiles) then v_role := 'admin'; else v_role := 'conseiller'; end if;
  insert into public.profiles (id, email, nom, prenom, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nom', ''), coalesce(new.raw_user_meta_data->>'prenom', ''), v_role)
  on conflict (id) do nothing;
  return new;
end; $function$;

create or replace function public.log_audit(p_action text, p_entite text, p_entite_id uuid, p_details jsonb default null::jsonb)
returns void language sql security definer set search_path to 'public' as $function$
insert into public.audit_log (user_id, action, entite, entite_id, details) values (auth.uid(), p_action, p_entite, p_entite_id, p_details);
$function$;

create or replace function public.email_sender_matched(p_expediteur text) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $function$
with a as (select lower(trim(coalesce(substring(p_expediteur from '<([^>]+)>'), p_expediteur))) as addr)
select coalesce((select true from a where a.addr is not null and a.addr <> '' and (
exists (select 1 from public.contacts c where lower(c.email) = a.addr)
or exists (select 1 from public.formateurs f where lower(f.email) = a.addr)
or exists (select 1 from public.candidats k where lower(k.email) = a.addr)) limit 1), false);
$function$;

-- creer_jeton_mcp : retirer le bloc « if not public.is_crm_member() then … end if; »
-- (définition d'origine identique au reste de la fonction dans 01_crm_hardening.sql)
-- is_crm_member() peut être conservée : elle n'a aucun effet seule.
