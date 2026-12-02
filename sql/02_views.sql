-- =====================================================================
-- PAINÉIS DE VENDAS · Black e Seven Lounge
-- Script 2 de 3 · visões que alimentam os painéis
-- Rodar depois do 01_schema.sql, no projeto do AINEXXAS.
-- security_invoker = true faz as visões respeitarem o RLS de quem está logado.
-- =====================================================================

-- Uma linha por noite: venda, clientes, couvert, itens
create or replace view paineis.v_noites with (security_invoker = true) as
select
  v.casa_id,
  v.data_operacional,
  extract(isodow from v.data_operacional)::smallint                                  as dia_semana,   -- 1 = segunda
  coalesce(sum(v.valor_total) filter (where not p.conta_cliente), 0)                  as venda,
  coalesce(sum(v.qtde)        filter (where p.conta_cliente), 0)                      as clientes,
  coalesce(sum(v.qtde)        filter (where p.conta_cliente and v.hora between 6 and 19), 0) as clientes_antes_20h,
  coalesce(sum(v.qtde)        filter (where p.eh_couvert and v.tipo = 'venda'), 0)    as couvert_qtd,
  coalesce(sum(v.valor_total) filter (where p.eh_couvert), 0)                         as couvert_valor,
  coalesce(sum(v.qtde)        filter (where not p.conta_cliente and v.tipo = 'venda'), 0) as itens,
  coalesce(sum(v.qtde)        filter (where v.tipo = 'cortesia'), 0)                  as cortesias_qtd,
  coalesce(sum(v.valor_total) filter (where v.tipo = 'estorno'), 0)                   as estornos_valor
from paineis.vendas_itens v
join paineis.produtos p on p.id = v.produto_id
group by v.casa_id, v.data_operacional;

-- Venda por noite e categoria
create or replace view paineis.v_categorias_noite with (security_invoker = true) as
select v.casa_id, v.data_operacional, p.categoria,
       sum(v.qtde) as qtde, sum(v.valor_total) as valor
from paineis.vendas_itens v
join paineis.produtos p on p.id = v.produto_id
where not p.conta_cliente
group by 1, 2, 3;

-- Venda por janela de 30 minutos (só sistemas com horário)
create or replace view paineis.v_vendas_30min with (security_invoker = true) as
select v.casa_id, v.data_operacional, p.categoria,
       (date_trunc('hour', v.data_hora)
         + case when extract(minute from v.data_hora) >= 30 then interval '30 minutes' else interval '0' end)::time as janela,
       sum(v.qtde) filter (where not p.conta_cliente) as qtde,
       sum(v.valor_total) filter (where not p.conta_cliente) as valor,
       sum(v.qtde) filter (where p.conta_cliente) as chegadas,
       sum(v.qtde) filter (where p.eh_couvert) as couverts
from paineis.vendas_itens v
join paineis.produtos p on p.id = v.produto_id
where v.data_hora is not null
group by 1, 2, 3, 4;

-- Produto por mês (ranking, preço médio, variação)
create or replace view paineis.v_produtos_mes with (security_invoker = true) as
select v.casa_id,
       date_trunc('month', v.data_operacional)::date as mes,
       p.id as produto_id,
       coalesce(p.nome_padrao, p.nome) as produto,
       p.categoria,
       v.sistema,
       sum(v.qtde)        filter (where v.tipo = 'venda')    as qtde,
       sum(v.valor_total)                                     as valor,
       sum(v.qtde)        filter (where v.tipo = 'cortesia') as cortesias_qtd
from paineis.vendas_itens v
join paineis.produtos p on p.id = v.produto_id
where not p.conta_cliente
group by 1, 2, 3, 4, 5, 6;

-- DRE por mês (regime de caixa: data do movimento)
create or replace view paineis.v_dre_mes with (security_invoker = true) as
select d.casa_id,
       date_trunc('month', d.data_movimento)::date as mes,
       coalesce(m.bloco, 'operacao')               as bloco,
       coalesce(m.linha, 'Sem classificação')      as linha,
       sum(d.valor)                                as valor
from paineis.despesas d
left join paineis.dre_mapa m on m.casa_id = d.casa_id and m.categoria = d.categoria
group by 1, 2, 3, 4;

grant select on paineis.v_noites, paineis.v_categorias_noite, paineis.v_vendas_30min,
  paineis.v_produtos_mes, paineis.v_dre_mes to authenticated, service_role;
revoke all on paineis.v_noites, paineis.v_categorias_noite, paineis.v_vendas_30min,
  paineis.v_produtos_mes, paineis.v_dre_mes from anon, public;
