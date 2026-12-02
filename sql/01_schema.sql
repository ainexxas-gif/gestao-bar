-- =====================================================================
-- PAINÉIS DE VENDAS · Black e Seven Lounge
-- Script 1 de 3 · schema, tabelas, gatilhos, índices e segurança (RLS)
--
-- ONDE RODAR: SQL Editor do projeto do AINEXXAS (conta ainexxas@gmail.com).
-- Antes de colar, confira no canto superior esquerdo do Supabase o nome
-- do projeto. NÃO rode no projeto "Araguaia MC".
--
-- Pode rodar mais de uma vez: tudo usa "if not exists" / "or replace".
-- =====================================================================

create schema if not exists paineis;
comment on schema paineis is 'Painéis de vendas do Black e do Seven Lounge';

-- ---------------------------------------------------------------------
-- Casas (estabelecimentos)
-- ---------------------------------------------------------------------
create table if not exists paineis.casas (
  id           smallint generated always as identity primary key,
  slug         text not null unique check (slug ~ '^[a-z0-9_-]+$'),
  nome         text not null,
  hora_virada  smallint not null default 6 check (hora_virada between 0 and 12),
  criado_em    timestamptz not null default now()
);
comment on column paineis.casas.hora_virada is
  'Vendas antes desta hora contam para a noite anterior (ex.: 6 = até 05h59).';

-- ---------------------------------------------------------------------
-- Quem pode ver cada casa (ligado ao login do Supabase Auth)
-- papel: leitura = só vê o painel · admin = também importa dados
-- ---------------------------------------------------------------------
create table if not exists paineis.acessos (
  user_id   uuid not null references auth.users(id) on delete cascade,
  casa_id   smallint not null references paineis.casas(id) on delete cascade,
  papel     text not null default 'leitura' check (papel in ('leitura','admin')),
  criado_em timestamptz not null default now(),
  primary key (user_id, casa_id)
);

-- ---------------------------------------------------------------------
-- Produtos e categorias (equivale à aba BD da planilha)
-- ---------------------------------------------------------------------
create table if not exists paineis.produtos (
  id             bigint generated always as identity primary key,
  casa_id        smallint not null references paineis.casas(id) on delete cascade,
  nome           text not null,               -- nome exatamente como vem no relatório
  nome_padrao    text,                        -- nome unificado entre sistemas (Seven)
  categoria      text not null default 'Sem categoria',
  subcategoria   text,
  conta_cliente  boolean not null default false,  -- ex.: ENTRADA no Black
  eh_couvert     boolean not null default false,
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now(),
  unique (casa_id, nome)
);

-- ---------------------------------------------------------------------
-- Registro de cada arquivo importado
-- ---------------------------------------------------------------------
create table if not exists paineis.importacoes (
  id             bigint generated always as identity primary key,
  casa_id        smallint not null references paineis.casas(id) on delete cascade,
  tipo           text not null check (tipo in ('vendas','despesas')),
  sistema        text not null,          -- 'pdv', 'casa_fixa', 'produtos_dia', 'extrato'...
  arquivo        text not null,
  periodo_de     date,
  periodo_ate    date,
  linhas         integer,
  valor_total    numeric(14,2),
  observacao     text,
  importado_por  uuid default auth.uid(),
  importado_em   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Vendas item a item
--   data_hora      hora local do lançamento (nula em relatórios só por dia)
--   data_operacional  a "noite" a que a venda pertence (preenchida pelo gatilho)
--   tipo           venda · cortesia (valor zero) · estorno (valor negativo)
-- ---------------------------------------------------------------------
create table if not exists paineis.vendas_itens (
  id                bigint generated always as identity primary key,
  casa_id           smallint not null references paineis.casas(id) on delete cascade,
  sistema           text not null default 'pdv',
  importacao_id     bigint references paineis.importacoes(id) on delete cascade,
  produto_id        bigint references paineis.produtos(id),
  descricao         text not null,
  data_hora         timestamp,
  data_operacional  date not null,
  hora              smallint check (hora between 0 and 23),
  qtde              numeric(12,3) not null default 1,
  valor_unitario    numeric(12,2),
  valor_total       numeric(14,2) not null,
  tipo              text not null default 'venda' check (tipo in ('venda','cortesia','estorno')),
  comanda           text,
  atendente         text,
  criado_em         timestamptz not null default now()
);

create index if not exists vendas_itens_casa_dia_idx     on paineis.vendas_itens (casa_id, data_operacional);
create index if not exists vendas_itens_casa_prod_dia_idx on paineis.vendas_itens (casa_id, produto_id, data_operacional);
create index if not exists vendas_itens_importacao_idx   on paineis.vendas_itens (importacao_id);

-- ---------------------------------------------------------------------
-- Despesas (extrato financeiro) e o mapa para a DRE gerencial
-- valor positivo = saída de caixa
-- ---------------------------------------------------------------------
create table if not exists paineis.despesas (
  id                bigint generated always as identity primary key,
  casa_id           smallint not null references paineis.casas(id) on delete cascade,
  importacao_id     bigint references paineis.importacoes(id) on delete cascade,
  data_movimento    date not null,
  data_competencia  date,
  categoria         text not null,
  centro_custo      text,
  descricao         text,
  observacao        text,
  conta_bancaria    text,
  valor             numeric(14,2) not null,
  criado_em         timestamptz not null default now()
);
create index if not exists despesas_casa_mov_idx on paineis.despesas (casa_id, data_movimento);
create index if not exists despesas_importacao_idx on paineis.despesas (importacao_id);

create table if not exists paineis.dre_mapa (
  casa_id    smallint not null references paineis.casas(id) on delete cascade,
  categoria  text not null,                 -- categoria exatamente como vem no extrato
  bloco      text not null check (bloco in ('impostos','cmv','atracoes','equipe','operacao','socios','investimentos','financiamento','repasse')),
  linha      text not null,                 -- nome da linha que aparece na DRE
  primary key (casa_id, categoria)
);

-- ---------------------------------------------------------------------
-- Metas mensais
-- ---------------------------------------------------------------------
create table if not exists paineis.metas (
  casa_id     smallint not null references paineis.casas(id) on delete cascade,
  ano         smallint not null check (ano between 2020 and 2100),
  mes         smallint not null check (mes between 1 and 12),
  meta_venda  numeric(14,2) not null,
  primary key (casa_id, ano, mes)
);

-- ---------------------------------------------------------------------
-- Gatilho: calcula a noite e a hora, e liga a venda ao produto
-- (cria o produto como 'Sem categoria' se ele ainda não existir)
-- ---------------------------------------------------------------------
create or replace function paineis.tg_vendas_itens_preparar()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_virada smallint;
begin
  if new.data_hora is not null then
    select c.hora_virada into v_virada from paineis.casas c where c.id = new.casa_id;
    new.data_operacional := (new.data_hora - make_interval(hours => coalesce(v_virada, 6)))::date;
    new.hora := extract(hour from new.data_hora)::smallint;
  elsif new.data_operacional is null then
    raise exception 'Informe data_hora ou data_operacional para a venda "%"', new.descricao;
  end if;

  new.descricao := btrim(new.descricao);

  if new.produto_id is null then
    insert into paineis.produtos (casa_id, nome)
    values (new.casa_id, new.descricao)
    on conflict (casa_id, nome) do nothing;
    select p.id into new.produto_id
    from paineis.produtos p
    where p.casa_id = new.casa_id and p.nome = new.descricao;
  end if;

  return new;
end;
$$;

drop trigger if exists vendas_itens_preparar on paineis.vendas_itens;
create trigger vendas_itens_preparar
before insert or update of data_hora, data_operacional, descricao, produto_id
on paineis.vendas_itens
for each row execute function paineis.tg_vendas_itens_preparar();

-- ---------------------------------------------------------------------
-- Função de acesso usada pelas políticas
-- ---------------------------------------------------------------------
create or replace function paineis.tem_acesso(p_casa smallint, p_admin boolean default false)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from paineis.acessos a
    where a.user_id = (select auth.uid())
      and a.casa_id = p_casa
      and (not p_admin or a.papel = 'admin')
  );
$$;

-- Apaga um período antes de reimportar (evita duplicar vendas)
create or replace function paineis.limpar_periodo(p_casa smallint, p_sistema text, p_de date, p_ate date)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare n integer;
begin
  if not paineis.tem_acesso(p_casa, true) and (select auth.role()) <> 'service_role' then
    raise exception 'Sem permissão de admin para esta casa';
  end if;
  delete from paineis.vendas_itens
  where casa_id = p_casa and sistema = p_sistema and data_operacional between p_de and p_ate;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---------------------------------------------------------------------
-- Segurança: RLS ligado em tudo. Sem login, nada é visível.
-- ---------------------------------------------------------------------
alter table paineis.casas         enable row level security;
alter table paineis.acessos       enable row level security;
alter table paineis.produtos      enable row level security;
alter table paineis.importacoes   enable row level security;
alter table paineis.vendas_itens  enable row level security;
alter table paineis.despesas      enable row level security;
alter table paineis.dre_mapa      enable row level security;
alter table paineis.metas         enable row level security;

-- leitura
drop policy if exists casas_ler on paineis.casas;
create policy casas_ler on paineis.casas for select to authenticated using (paineis.tem_acesso(id));

drop policy if exists acessos_ler_proprio on paineis.acessos;
create policy acessos_ler_proprio on paineis.acessos for select to authenticated using (user_id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['produtos','importacoes','vendas_itens','despesas','dre_mapa','metas'] loop
    execute format('drop policy if exists %1$s_ler on paineis.%1$s', t);
    execute format('create policy %1$s_ler on paineis.%1$s for select to authenticated using (paineis.tem_acesso(casa_id))', t);
    execute format('drop policy if exists %1$s_admin on paineis.%1$s', t);
    execute format('create policy %1$s_admin on paineis.%1$s for all to authenticated using (paineis.tem_acesso(casa_id, true)) with check (paineis.tem_acesso(casa_id, true))', t);
  end loop;
end $$;

-- permissões (anon não acessa nada; RLS decide o resto)
revoke all on schema paineis from anon, public;
revoke all on all tables in schema paineis from anon, public;
revoke all on all functions in schema paineis from anon, public;

grant usage on schema paineis to authenticated, service_role;
grant select on all tables in schema paineis to authenticated;
grant insert, update, delete on paineis.produtos, paineis.importacoes, paineis.vendas_itens,
  paineis.despesas, paineis.dre_mapa, paineis.metas to authenticated;
grant all on all tables in schema paineis to service_role;
grant all on all sequences in schema paineis to authenticated, service_role;
grant execute on function paineis.tem_acesso(smallint, boolean) to authenticated, service_role;
grant execute on function paineis.limpar_periodo(smallint, text, date, date) to authenticated, service_role;

alter default privileges in schema paineis revoke all on tables from anon, public;
alter default privileges in schema paineis grant select on tables to authenticated;
alter default privileges in schema paineis grant all on tables to service_role;
