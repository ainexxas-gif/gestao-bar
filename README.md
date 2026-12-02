# Gestão Bar

Painel de gestão para bares e casas noturnas. Cada casa (hoje **Black** e **Seven Lounge**) tem painel gerencial, comparativo 2025 × 2026, análises por horário e importação de vendas, com controle de quem vê cada casa. O nome do app fica em `config.js` (`APP_NOME`).

Site estático (HTML, CSS e JS puros) que lê e grava no **Supabase do AINEXXAS**. Hospedagem no **Render** (Static Site).

```
index.html            login + app
config.js             nome do app, endereço e chave pública do Supabase
css/painel.css        visual dos painéis
css/app.css           login, cabeçalho, barra do celular, importação, usuários
js/login.js           celular em 3D do login
js/dados.js           converte o JSON do banco no formato dos painéis
js/painel.js          painéis (Gerencial, Comparativo, Análises)
js/app.js             login, casas, permissões, importação e usuários
sql/                  scripts do banco (rodar na ordem)
manifest.webmanifest  permite "Adicionar à tela inicial" no celular
```

## 1. Banco (Supabase do AINEXXAS)
> Confira o nome do projeto no topo do Supabase antes de rodar. **Não use o projeto "Araguaia MC".**

1. **SQL Editor**: rode `sql/01_schema.sql`, `02_views.sql`, `03_seed.sql` e `04_app.sql`, nessa ordem.
2. **Project Settings → Data API → Exposed schemas**: adicione `paineis`.
3. **Authentication → Users → Add user**: crie o seu usuário com e-mail e senha (marque *Auto Confirm User*).
4. **SQL Editor**: torne-se superadmin (troque o e-mail; é a última instrução do `04_app.sql`):
   ```sql
   insert into paineis.perfis (user_id, email, nome, superadmin)
   select u.id, lower(u.email), split_part(u.email, '@', 1), true
   from auth.users u where lower(u.email) = lower('seu@email.com')
   on conflict (user_id) do update set superadmin = true;
   ```
   Usuários de outros apps do mesmo projeto não aparecem no painel: só entra quem você convidar.
5. **Authentication → URL Configuration**: em *Site URL* e em *Redirect URLs*, coloque o endereço do site no Render (ex.: `https://gestao-bar.onrender.com`). Sem isso, os links de convite e de troca de senha não voltam para o site.
6. **Authentication → Sign In / Providers → Email**: deixe *Allow new users to sign up* ligado, porque o convite do site cria a conta da pessoa. Quem se cadastra sozinho entra mas não vê nada até você liberar uma casa.

## 2. Configuração do site
Em `config.js`, preencha `SUPABASE_URL` e `SUPABASE_ANON_KEY` (Project Settings → API → chave **anon public**). Nunca use a chave `service_role` no site.

## 3. Render
New → **Static Site** → escolha este repositório → *Build command* vazio → *Publish directory* `.` → Create. O `render.yaml` já traz essas opções.

## 4. Primeira carga de dados
Entre no site → **Importar** → casa Black → envie `black_vendas_2025.csv` e depois `black_vendas_2026.csv` (enviados à parte, não ficam no GitHub). Cada arquivo leva alguns minutos. Não feche a página durante a importação.

Depois, todo mês: **Importar** → o Excel de vendas do PDV. O período do arquivo substitui o que já existe, então importar de novo não duplica.

## Permissões
| Papel | O que faz |
|---|---|
| Leitura | Vê os painéis da casa |
| Admin | Também importa vendas e define categorias de produtos novos |
| Superadmin | Vê todas as casas e gerencia usuários na aba **Usuários** |

Tudo é protegido no banco (RLS): mesmo com a chave pública, sem login nada aparece, e cada pessoa só lê as casas liberadas para ela.

## Formatos de importação aceitos
- Relatório de vendas por item do PDV com data e hora na mesma coluna (`dd/mm/aaaa hh:mm:ss`), como o de outubro/2026.
- Relatório antigo "Pág. 1" com data e hora em colunas separadas.
- CSV com as colunas `data_hora, data_operacional, descricao, qtde, valor_unitario, valor_total`.

O Seven usa outros relatórios (produtos por dia e Casa Fixa). O importador ganha esses formatos quando os arquivos do Seven forem enviados.
