-- Appliqué au projet du CRM : expose le schéma exmar à l'API (sans retirer public et
-- graphql_public, relevés auparavant via l'erreur PGRST106) et donne l'accès
-- administrateur Exmar aux administrateurs du CRM, qui se connectent avec leurs
-- identifiants habituels.
alter role authenticator set pgrst.db_schemas = 'public, graphql_public, exmar';
notify pgrst, 'reload config';
notify pgrst, 'reload schema';

insert into exmar.profiles (id, email, full_name, role, approved)
select p.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', ''), 'admin', true
from public.profiles p join auth.users u on u.id = p.id
where p.role = 'admin' or p.is_admin
on conflict (id) do update set role = 'admin', approved = true;
