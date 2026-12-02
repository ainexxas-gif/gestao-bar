-- =====================================================================
-- PAINÉIS DE VENDAS · Black e Seven Lounge
-- Script 4 · usuários do site, permissões e dados prontos para os painéis
-- Rodar depois do 03_seed.sql, no projeto do AINEXXAS. Pode rodar de novo.
-- No fim do arquivo há UMA linha para trocar pelo seu e-mail.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Perfis: um por usuário do Supabase Auth (criado sozinho no cadastro)
-- superadmin = gerencia usuários e enxerga todas as casas
-- ---------------------------------------------------------------------
create table if not exists paineis.perfis (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  nome        text,
  superadmin  boolean not null default false,
  criado_em   timestamptz not null default now()
);

-- Convites: acesso combinado antes de a pessoa criar a conta
create table if not exists paineis.convites (
  email      text not null,
  casa_id    smallint not null references paineis.casas(id) on delete cascade,
  papel      text not null default 'leitura' check (papel in ('leitura','admin')),
  criado_por uuid default auth.uid(),
  criado_em  timestamptz not null default now(),
  primary key (email, casa_id)
);

create or replace function paineis.eh_superadmin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.superadmin from paineis.perfis p where p.user_id = (select auth.uid())), false);
$$;

-- tem_acesso passa a liberar tudo para o superadmin
create or replace function paineis.tem_acesso(p_casa smallint, p_admin boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select paineis.eh_superadmin() or exists (
    select 1 from paineis.acessos a
    where a.user_id = (select auth.uid())
      and a.casa_id = p_casa
      and (not p_admin or a.papel = 'admin')
  );
$$;

-- quem pode gravar: admin da casa, superadmin, service_role ou o SQL Editor
create or replace function paineis.pode_gravar(p_casa smallint)
returns boolean language sql stable security definer set search_path = '' as $$
  select paineis.tem_acesso(p_casa, true)
      or coalesce((select auth.role()), '') = 'service_role'
      or (select auth.uid()) is null and session_user in ('postgres', 'supabase_admin');
$$;

-- Novo usuário no Auth: só entra no painel se tiver convite pendente.
-- (O projeto do AINEXXAS tem usuários de outros apps; eles NÃO viram perfis aqui.)
create or replace function paineis.tg_novo_usuario()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or not exists (select 1 from paineis.convites c where c.email = lower(new.email)) then
    return new;
  end if;
  insert into paineis.perfis (user_id, email, nome)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)))
  on conflict (user_id) do nothing;
  insert into paineis.acessos (user_id, casa_id, papel)
  select new.id, c.casa_id, c.papel from paineis.convites c where c.email = lower(new.email)
  on conflict (user_id, casa_id) do update set papel = excluded.papel;
  delete from paineis.convites where email = lower(new.email);
  return new;
end;
$$;

drop trigger if exists paineis_novo_usuario on auth.users;
create trigger paineis_novo_usuario after insert on auth.users
for each row execute function paineis.tg_novo_usuario();

-- Chamado pelo site logo depois do login: cria o perfil de quem entrou
-- e aplica convites feitos depois que a conta já existia.
create or replace function paineis.garantir_perfil()
returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid := auth.uid(); v_email text;
begin
  if v_id is null then return; end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_id;
  if v_email is null then return; end if;
  insert into paineis.perfis (user_id, email, nome)
  values (v_id, v_email, split_part(v_email, '@', 1))
  on conflict (user_id) do nothing;
  insert into paineis.acessos (user_id, casa_id, papel)
  select v_id, c.casa_id, c.papel from paineis.convites c where c.email = v_email
  on conflict (user_id, casa_id) do update set papel = excluded.papel;
  delete from paineis.convites where email = v_email;
end;
$$;

-- limpa perfis que uma versão anterior deste script possa ter criado para usuários de outros apps
delete from paineis.perfis p
where not p.superadmin
  and not exists (select 1 from paineis.acessos a where a.user_id = p.user_id);

alter table paineis.perfis   enable row level security;
alter table paineis.convites enable row level security;

drop policy if exists perfis_ler on paineis.perfis;
create policy perfis_ler on paineis.perfis for select to authenticated
  using (user_id = (select auth.uid()) or paineis.eh_superadmin());
drop policy if exists perfis_super on paineis.perfis;
create policy perfis_super on paineis.perfis for update to authenticated
  using (paineis.eh_superadmin()) with check (paineis.eh_superadmin());

drop policy if exists convites_super on paineis.convites;
create policy convites_super on paineis.convites for all to authenticated
  using (paineis.eh_superadmin()) with check (paineis.eh_superadmin());

drop policy if exists acessos_super on paineis.acessos;
create policy acessos_super on paineis.acessos for all to authenticated
  using (paineis.eh_superadmin()) with check (paineis.eh_superadmin());

-- ---------------------------------------------------------------------
-- Tabelas agregadas (deixam o painel rápido mesmo com milhões de vendas)
-- Atualizadas por paineis.recalcular() depois de cada importação
-- ---------------------------------------------------------------------
create table if not exists paineis.agg_hora (
  casa_id smallint not null references paineis.casas(id) on delete cascade,
  data_operacional date not null, hora smallint not null, categoria text not null,
  valor numeric(14,2) not null, qtde numeric(14,3) not null
);
create index if not exists agg_hora_idx on paineis.agg_hora (casa_id, data_operacional);

create table if not exists paineis.agg_prod_dia (
  casa_id smallint not null references paineis.casas(id) on delete cascade,
  data_operacional date not null, produto_id bigint not null,
  valor numeric(14,2) not null, qtde numeric(14,3) not null
);
create index if not exists agg_prod_dia_idx on paineis.agg_prod_dia (casa_id, data_operacional);

create table if not exists paineis.agg_slot (
  casa_id smallint not null references paineis.casas(id) on delete cascade,
  data_operacional date not null, slot smallint not null, categoria text not null,
  qtde numeric(14,3) not null, valor numeric(14,2) not null
);
create index if not exists agg_slot_idx on paineis.agg_slot (casa_id, data_operacional);

create table if not exists paineis.agg_prod_bloco (
  casa_id smallint not null references paineis.casas(id) on delete cascade,
  data_operacional date not null, produto_id bigint not null, bloco smallint not null,
  qtde numeric(14,3) not null, valor numeric(14,2) not null
);
create index if not exists agg_prod_bloco_idx on paineis.agg_prod_bloco (casa_id, data_operacional);

do $$
declare t text;
begin
  foreach t in array array['agg_hora','agg_prod_dia','agg_slot','agg_prod_bloco'] loop
    execute format('alter table paineis.%I enable row level security', t);
    execute format('drop policy if exists %1$s_ler on paineis.%1$s', t);
    execute format('create policy %1$s_ler on paineis.%1$s for select to authenticated using (paineis.tem_acesso(casa_id))', t);
  end loop;
end $$;

-- Recalcula os agregados de uma casa num período (sem datas = tudo)
create or replace function paineis.recalcular(p_casa smallint, p_de date default null, p_ate date default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_de date; v_ate date; n integer;
begin
  if not paineis.pode_gravar(p_casa) then raise exception 'Sem permissão de admin para esta casa'; end if;
  select coalesce(p_de, min(data_operacional)), coalesce(p_ate, max(data_operacional))
    into v_de, v_ate from paineis.vendas_itens where casa_id = p_casa;
  if p_de is null and p_ate is null and v_de is null then
    delete from paineis.agg_hora where casa_id = p_casa;
    delete from paineis.agg_prod_dia where casa_id = p_casa;
    delete from paineis.agg_slot where casa_id = p_casa;
    delete from paineis.agg_prod_bloco where casa_id = p_casa;
    return 0;
  end if;
  v_de := coalesce(v_de, p_de); v_ate := coalesce(v_ate, p_ate);

  delete from paineis.agg_hora       where casa_id = p_casa and data_operacional between v_de and v_ate;
  delete from paineis.agg_prod_dia   where casa_id = p_casa and data_operacional between v_de and v_ate;
  delete from paineis.agg_slot       where casa_id = p_casa and data_operacional between v_de and v_ate;
  delete from paineis.agg_prod_bloco where casa_id = p_casa and data_operacional between v_de and v_ate;

  insert into paineis.agg_hora (casa_id, data_operacional, hora, categoria, valor, qtde)
  select v.casa_id, v.data_operacional, coalesce(v.hora, -1),
         case when p.conta_cliente then 'Entrada' else p.categoria end,
         sum(v.valor_total), sum(v.qtde)
  from paineis.vendas_itens v join paineis.produtos p on p.id = v.produto_id
  where v.casa_id = p_casa and v.data_operacional between v_de and v_ate
  group by 1, 2, 3, 4;
  get diagnostics n = row_count;

  insert into paineis.agg_prod_dia (casa_id, data_operacional, produto_id, valor, qtde)
  select v.casa_id, v.data_operacional, v.produto_id, sum(v.valor_total), sum(v.qtde)
  from paineis.vendas_itens v
  where v.casa_id = p_casa and v.data_operacional between v_de and v_ate
  group by 1, 2, 3;

  -- janelas de 30 min a partir das 12h (slot 0 = 12h00, 24 = 0h00, 35 = 5h30)
  insert into paineis.agg_slot (casa_id, data_operacional, slot, categoria, qtde, valor)
  select v.casa_id, v.data_operacional,
         ((case when v.hora >= 12 then v.hora else v.hora + 24 end) - 12) * 2
           + case when extract(minute from v.data_hora) >= 30 then 1 else 0 end,
         case when p.conta_cliente then 'Entrada' else p.categoria end,
         sum(v.qtde), sum(v.valor_total)
  from paineis.vendas_itens v join paineis.produtos p on p.id = v.produto_id
  where v.casa_id = p_casa and v.data_operacional between v_de and v_ate and v.data_hora is not null
  group by 1, 2, 3, 4;

  -- faixas da noite: 0 até 20h · 1 20–22h · 2 22–0h · 3 0–2h · 4 depois das 2h
  insert into paineis.agg_prod_bloco (casa_id, data_operacional, produto_id, bloco, qtde, valor)
  select v.casa_id, v.data_operacional, v.produto_id,
         case when h < 20 then 0 when h < 22 then 1 when h < 24 then 2 when h < 26 then 3 else 4 end,
         sum(v.qtde), sum(v.valor_total)
  from (select vi.*, case when vi.hora >= 12 then vi.hora else vi.hora + 24 end as h
        from paineis.vendas_itens vi
        where vi.casa_id = p_casa and vi.data_operacional between v_de and v_ate and vi.data_hora is not null) v
  group by 1, 2, 3, 4;

  return n;
end;
$$;

-- Tudo que o painel precisa, num único JSON (respeita a permissão de quem chama)
create or replace function paineis.painel(p_casa smallint)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not paineis.tem_acesso(p_casa) then raise exception 'Sem acesso a esta casa'; end if;
  select jsonb_build_object(
    'casa', (select jsonb_build_object('id', c.id, 'slug', c.slug, 'nome', c.nome) from paineis.casas c where c.id = p_casa),
    'cats', coalesce((select jsonb_agg(jsonb_build_object('nome', x.categoria, 'valor', x.v) order by x.v desc)
                      from (select categoria, sum(valor) v from paineis.agg_hora where casa_id = p_casa and categoria <> 'Entrada' group by 1) x), '[]'),
    'cube', coalesce((select jsonb_agg(jsonb_build_array(to_char(a.data_operacional, 'YYYY-MM-DD'), a.hora, a.categoria, a.valor, a.qtde))
                      from paineis.agg_hora a where a.casa_id = p_casa), '[]'),
    'prods', coalesce((select jsonb_agg(jsonb_build_array(p.id, p.nome, case when p.conta_cliente then 'Entrada' else p.categoria end))
                       from paineis.produtos p where p.casa_id = p_casa
                         and exists (select 1 from paineis.agg_prod_dia d where d.casa_id = p_casa and d.produto_id = p.id)), '[]'),
    'pdia', coalesce((select jsonb_agg(jsonb_build_array(to_char(d.data_operacional, 'YYYY-MM-DD'), d.produto_id, d.valor, d.qtde))
                      from paineis.agg_prod_dia d where d.casa_id = p_casa), '[]'),
    'slots', coalesce((select jsonb_agg(jsonb_build_array(to_char(s.data_operacional, 'YYYY-MM-DD'), s.slot, s.categoria, s.qtde, s.valor))
                       from paineis.agg_slot s where s.casa_id = p_casa), '[]'),
    'pblk', coalesce((select jsonb_agg(jsonb_build_array(x.produto_id, x.ano, x.dow, x.bloco, x.qtde, x.valor))
                      from (select b.produto_id, extract(year from b.data_operacional)::int ano,
                                   extract(isodow from b.data_operacional)::int dow, b.bloco,
                                   sum(b.qtde) qtde, round(sum(b.valor), 1) valor
                            from paineis.agg_prod_bloco b where b.casa_id = p_casa group by 1, 2, 3, 4) x), '[]'),
    'atualizado', now()
  ) into r;
  return r;
end;
$$;

-- permissões
revoke all on paineis.perfis, paineis.convites, paineis.agg_hora, paineis.agg_prod_dia,
  paineis.agg_slot, paineis.agg_prod_bloco from anon, public;
grant select on paineis.perfis, paineis.agg_hora, paineis.agg_prod_dia, paineis.agg_slot, paineis.agg_prod_bloco to authenticated;
grant update on paineis.perfis to authenticated;
grant select, insert, update, delete on paineis.convites, paineis.acessos to authenticated;
grant all on paineis.perfis, paineis.convites, paineis.agg_hora, paineis.agg_prod_dia,
  paineis.agg_slot, paineis.agg_prod_bloco to service_role;
revoke all on function paineis.eh_superadmin(), paineis.pode_gravar(smallint), paineis.tg_novo_usuario(), paineis.garantir_perfil(),
  paineis.recalcular(smallint, date, date), paineis.painel(smallint) from anon, public;
grant execute on function paineis.eh_superadmin(), paineis.pode_gravar(smallint), paineis.garantir_perfil(),
  paineis.recalcular(smallint, date, date), paineis.painel(smallint) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- >>> TROQUE PELO SEU E-MAIL (o mesmo do login no site).
--     Crie antes o seu usuário em Authentication → Users → Add user.
--     Se o e-mail ainda não existir no Auth, esta linha não faz nada: crie e rode de novo.
-- ---------------------------------------------------------------------
insert into paineis.perfis (user_id, email, nome, superadmin)
select u.id, lower(u.email), split_part(u.email, '@', 1), true
from auth.users u
where lower(u.email) = lower('SEU_EMAIL_AQUI')
on conflict (user_id) do update set superadmin = true;
