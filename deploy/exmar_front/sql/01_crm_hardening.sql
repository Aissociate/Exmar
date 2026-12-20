-- =====================================================================
-- Durcissement du CRM Aissociate avant l'arrivée d'Exmar (auth partagée)
-- Projet Supabase : CRM Aissociate (vkirutbpxzybucuiyjnb)
--
-- Principe : un « membre du CRM » est un compte qui possède une ligne dans
-- public.profiles. Les comptes Exmar n'en ont pas. Une règle RESTRICTIVE
-- par table (combinée en ET avec les règles existantes) refuse tout accès
-- aux non-membres, sans rien changer pour les membres. Les règles anon
-- (formulaires publics, blog, page_views…) ne sont pas concernées.
-- =====================================================================

-- 1. Appartenance au CRM ------------------------------------------------
create or replace function public.is_crm_member()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (select 1 from public.profiles where id = auth.uid());
$$;

revoke all on function public.is_crm_member() from public, anon;
grant execute on function public.is_crm_member() to authenticated, service_role;

-- 2. Les comptes Exmar ne reçoivent pas de profil CRM ----------------------
--    Marqueur posé à l'inscription Exmar (user_metadata.app = 'exmar') ou par
--    un administrateur (app_metadata.app = 'exmar'). Un marqueur falsifié ne
--    peut que RETIRER des droits CRM, jamais en donner.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_role public.user_role;
begin
  if coalesce(new.raw_app_meta_data->>'app', new.raw_user_meta_data->>'app') = 'exmar' then
    return new;
  end if;

  if not exists (select 1 from public.profiles) then
    v_role := 'admin';
  else
    v_role := 'conseiller';
  end if;

  insert into public.profiles (id, email, nom, prenom, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nom', ''),
    coalesce(new.raw_user_meta_data->>'prenom', ''),
    v_role
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

-- 3. Règle restrictive sur chaque table du schéma public -------------------
do $$
declare
  t record;
begin
  for t in
    select c.relname
    from pg_class c
    where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p')
      and c.relrowsecurity
      and not c.relispartition
  loop
    execute format('drop policy if exists crm_members_only on public.%I', t.relname);
    execute format(
      'create policy crm_members_only on public.%I as restrictive for all to authenticated '
      'using ((select public.is_crm_member())) with check ((select public.is_crm_member()))',
      t.relname
    );
  end loop;
end $$;

-- 4. Stockage : les non-membres n'accèdent qu'aux compartiments exmar-* -----
drop policy if exists crm_members_only on storage.objects;
create policy crm_members_only on storage.objects
  as restrictive for all to authenticated
  using (bucket_id like 'exmar-%' or (select public.is_crm_member()))
  with check (bucket_id like 'exmar-%' or (select public.is_crm_member()));

-- 5. Fonctions SQL appelables par tout compte connecté ---------------------
--    auth.uid() nul = appel interne (service_role, déclencheur) : inchangé.
create or replace function public.creer_jeton_mcp(p_libelle text, p_jours integer default null::integer)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_uid uuid := auth.uid();
  v_jeton text;
  v_id uuid;
  v_expire timestamptz;
begin
  if v_uid is null then
    raise exception 'Non authentifié' using errcode = '28000';
  end if;
  if not public.is_crm_member() then
    raise exception 'Réservé aux membres du CRM' using errcode = '42501';
  end if;
  if p_libelle is null or length(btrim(p_libelle)) not between 1 and 80 then
    raise exception 'Libellé requis (80 caractères max)';
  end if;
  if p_jours is not null and (p_jours < 1 or p_jours > 3650) then
    raise exception 'Durée de validité invalide';
  end if;
  if (select count(*) from mcp_jetons
       where user_id = v_uid and revoked_at is null
         and (expires_at is null or expires_at > now())) >= 10 then
    raise exception 'Maximum 10 jetons actifs : révoquez-en un d''abord';
  end if;
  v_jeton := 'crm_mcp_' || rtrim(translate(encode(gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  v_expire := case when p_jours is null then null else now() + make_interval(days => p_jours) end;
  insert into mcp_jetons (user_id, libelle, empreinte, prefixe, expires_at)
  values (v_uid, btrim(p_libelle), encode(digest(v_jeton, 'sha256'), 'hex'), left(v_jeton, 12), v_expire)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'jeton', v_jeton, 'prefixe', left(v_jeton, 12), 'expires_at', v_expire);
end;
$function$;

create or replace function public.log_audit(p_action text, p_entite text, p_entite_id uuid, p_details jsonb default null::jsonb)
returns void
language sql
security definer
set search_path to 'public'
as $function$
insert into public.audit_log (user_id, action, entite, entite_id, details)
select auth.uid(), p_action, p_entite, p_entite_id, p_details
where auth.uid() is null or public.is_crm_member();
$function$;

create or replace function public.email_sender_matched(p_expediteur text)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
with a as (
select lower(trim(coalesce(substring(p_expediteur from '<([^>]+)>'), p_expediteur))) as addr
)
select coalesce((
select true
from a
where (auth.uid() is null or public.is_crm_member())
and a.addr is not null and a.addr <> '' and (
exists (select 1 from public.contacts   c where lower(c.email) = a.addr)
or exists (select 1 from public.formateurs f where lower(f.email) = a.addr)
or exists (select 1 from public.candidats  k where lower(k.email) = a.addr)
)
limit 1
), false);
$function$;
