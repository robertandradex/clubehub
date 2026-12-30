-- ClubeHub — Row Level Security (aplicar no Supabase: SQL Editor)
-- Pressupõe as tabelas existentes: profiles, expositores, produtos,
-- categorias, expositor_config, vendas, associados, convites.
-- profiles(id uuid PK = auth.users.id, nome, role, expositor_id)
-- role ∈ ('superadmin','admin','cliente').
-- Idempotente: pode rodar de novo. service_role (webhooks/checkout no
-- servidor) ignora RLS por design e nunca vai para o navegador.

-- ── Helpers (security definer evita recursão nas policies de profiles) ─────
create or replace function public.current_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.current_expositor_id()
returns uuid language sql stable security definer set search_path = public as $$
  select expositor_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_superadmin()
returns boolean language sql stable as $$ select public.current_role() = 'superadmin' $$;

create or replace function public.is_admin()
returns boolean language sql stable as $$ select public.current_role() in ('admin','superadmin') $$;

-- Admin local só alcança a própria máquina; superadmin alcança todas.
create or replace function public.can_manage_expositor(target uuid)
returns boolean language sql stable as $$
  select public.is_superadmin()
      or (public.current_role() = 'admin' and public.current_expositor_id() = target)
$$;

-- ── profiles: ninguém se promove sozinho ────────────────────────────────────
alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_insert on public.profiles;
drop policy if exists profiles_update on public.profiles;
drop policy if exists profiles_delete on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid() and coalesce(role,'cliente') = 'cliente');
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_superadmin())
  with check (id = auth.uid() or public.is_superadmin());
create policy profiles_delete on public.profiles for delete to authenticated
  using (public.is_superadmin());

create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role
      or new.expositor_id is distinct from old.expositor_id)
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_superadmin() then
    raise exception 'role/expositor_id só podem ser alterados por superadmin';
  end if;
  return new;
end $$;
drop trigger if exists guard_profile_role on public.profiles;
create trigger guard_profile_role before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ── Catálogo público (vitrine): leitura livre, escrita só admin ────────────
alter table public.expositores enable row level security;
drop policy if exists expositores_select on public.expositores;
drop policy if exists expositores_write on public.expositores;
create policy expositores_select on public.expositores for select to anon, authenticated using (true);
create policy expositores_write on public.expositores for all to authenticated
  using (public.can_manage_expositor(id)) with check (public.can_manage_expositor(id));

alter table public.produtos enable row level security;
drop policy if exists produtos_select on public.produtos;
drop policy if exists produtos_write on public.produtos;
create policy produtos_select on public.produtos for select to anon, authenticated using (true);
create policy produtos_write on public.produtos for all to authenticated
  using (public.can_manage_expositor(expositor_id))
  with check (public.can_manage_expositor(expositor_id));

alter table public.categorias enable row level security;
drop policy if exists categorias_select on public.categorias;
drop policy if exists categorias_write on public.categorias;
create policy categorias_select on public.categorias for select to anon, authenticated using (true);
create policy categorias_write on public.categorias for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Config da vitrine é lida sem login; escrita só admin da máquina.
-- Atenção: infinitepay_handle fica legível via anon nesta tabela; se isso
-- importar, mover o handle para tabela separada só-admin.
alter table public.expositor_config enable row level security;
drop policy if exists expositor_config_select on public.expositor_config;
drop policy if exists expositor_config_write on public.expositor_config;
create policy expositor_config_select on public.expositor_config for select to anon, authenticated using (true);
create policy expositor_config_write on public.expositor_config for all to authenticated
  using (public.can_manage_expositor(expositor_id))
  with check (public.can_manage_expositor(expositor_id));

-- ── vendas: cliente vê as próprias; admin vê as da máquina; anon nada ──────
-- Criação/atualização de pagamento acontece no servidor (service_role).
alter table public.vendas enable row level security;
drop policy if exists vendas_select on public.vendas;
drop policy if exists vendas_write on public.vendas;
create policy vendas_select on public.vendas for select to authenticated
  using (usuario_id = auth.uid() or public.can_manage_expositor(expositor_id));
create policy vendas_write on public.vendas for all to authenticated
  using (public.can_manage_expositor(expositor_id))
  with check (public.can_manage_expositor(expositor_id));

-- ── associados / convites ───────────────────────────────────────────────────
alter table public.associados enable row level security;
drop policy if exists associados_select on public.associados;
drop policy if exists associados_insert on public.associados;
drop policy if exists associados_update on public.associados;
drop policy if exists associados_delete on public.associados;
create policy associados_select on public.associados for select to authenticated
  using (usuario_id = auth.uid() or public.can_manage_expositor(expositor_id));
create policy associados_insert on public.associados for insert to authenticated
  with check (usuario_id = auth.uid() or public.can_manage_expositor(expositor_id));
create policy associados_update on public.associados for update to authenticated
  using (public.can_manage_expositor(expositor_id))
  with check (public.can_manage_expositor(expositor_id));
create policy associados_delete on public.associados for delete to authenticated
  using (usuario_id = auth.uid() or public.can_manage_expositor(expositor_id));

-- O fluxo atual de resgate lê/apaga o convite no cliente, então usuário
-- logado precisa select/delete. Isso expõe códigos a qualquer conta logada;
-- evolução recomendada: RPC security definer de resgate e fechar aqui.
alter table public.convites enable row level security;
drop policy if exists convites_select on public.convites;
drop policy if exists convites_insert on public.convites;
drop policy if exists convites_delete on public.convites;
create policy convites_select on public.convites for select to authenticated using (true);
create policy convites_insert on public.convites for insert to authenticated
  with check (public.can_manage_expositor(expositor_id));
create policy convites_delete on public.convites for delete to authenticated using (true);

-- ── Bootstrap do dono (rodar uma vez, trocando o e-mail) ────────────────────
-- insert into public.profiles (id, nome, role)
-- select id, 'Administrador', 'superadmin' from auth.users
-- where email = 'SEU-EMAIL-AQUI'
-- on conflict (id) do update set role = 'superadmin';
--
-- Conferência: select tablename, rowsecurity from pg_tables
--   where schemaname = 'public';
--             select * from pg_policies where schemaname = 'public';
