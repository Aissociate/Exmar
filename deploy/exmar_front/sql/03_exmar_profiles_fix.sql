-- Appliqué après 02 : une règle relisant exmar.profiles dans sa propre clause
-- with check provoquait une récursion infinie. L'interdiction de s'auto-approuver
-- ou de changer son rôle passe donc par un déclencheur.
drop policy if exists profiles_update_self on exmar.profiles;
create policy profiles_update_self on exmar.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create or replace function exmar.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = exmar, public
as $$
begin
  if auth.uid() is not null and not exmar.is_admin()
     and (new.approved is distinct from old.approved or new.role is distinct from old.role) then
    raise exception 'Seul un administrateur Exmar peut changer l''approbation ou le rôle' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function exmar.protect_profile_fields() from public, anon, authenticated;
drop trigger if exists protect_profile_fields on exmar.profiles;
create trigger protect_profile_fields before update on exmar.profiles
  for each row execute function exmar.protect_profile_fields();
