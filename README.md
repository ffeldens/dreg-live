# Diagnóstico Comercial DREG ao Vivo — Sales Club

App de palco com duas telas:

- `/` — formulário público (celular): 10 perguntas Likert + 1 aberta + identificação, resultado na hora.
- `/live` — telão (projetor): respondentes, nota geral, ranking das perguntas, ranking DREG e nuvem de palavras em tempo real.
- `/resultado/[id]` — resultado individual (link do e-mail).
- `/admin` — criar/abrir/fechar/selecionar sessão, exportar CSV, reenviar e-mails, ocultar resposta.

Especificação completa: `PRD_Diagnostico_DREG_Live.md` (fora deste repo, com o Felipe).

## Stack

Next.js 15 (App Router, TypeScript strict) · Tailwind · Supabase (Postgres + Realtime) · Resend · zod · framer-motion · qrcode.react.

## Setup do zero

### 1. Projeto Supabase

1. Criar um projeto novo em [supabase.com](https://supabase.com).
2. Abrir **SQL Editor** → colar o conteúdo inteiro de `supabase/schema.sql` → Run.
   - Se preferir CLI: `supabase link --project-ref <ref>` (exige um Personal Access Token de `supabase login`) e depois `supabase db push --db-url "<connection-string-com-senha>"`. Sem o token/senha do banco, o CLI não aplica DDL — use o SQL Editor.
3. Em **Database → Replication**, confirmar que a tabela `responses` está na publicação `supabase_realtime` (o script já roda `alter publication supabase_realtime add table responses`, mas vale conferir na UI).
4. Copiar em **Project Settings → API**: `Project URL`, `anon public key` e `service_role key`.

### 2. Variáveis de ambiente

Copiar `.env.example` para `.env.local` e preencher:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=      # so server-side, nunca no cliente
RESEND_API_KEY=
RESEND_FROM="Sales Club <diagnostico@mudacao.com.br>"
ADMIN_PASSWORD=
NEXT_PUBLIC_SITE_URL=https://diagnostico.mudacao.com.br
```

`.env.local` já está no `.gitignore` — nunca commitar.

### 3. Resend (e-mail)

1. Verificar o domínio **mudacao.com.br** no Resend (Domains → Add Domain) — configurar os registros DKIM/SPF/DMARC indicados no DNS.
2. **Fazer isso com pelo menos 48h de antecedência** — propagação de DNS/DKIM não é instantânea.
3. Gerar uma API key e colocar em `RESEND_API_KEY`.
4. Sem `RESEND_API_KEY`, o app funciona normalmente: `email_sent` fica `false` e o admin pode reenviar depois.

### 4. Instalar e rodar

```bash
npm install
npm run dev       # http://localhost:3000
npm run typecheck
npm run test       # vitest - calculo de notas e nuvem de palavras
npm run build
```

### 5. Deploy (Vercel)

1. Importar o repo na Vercel (o Felipe faz isso — este projeto não tem remoto configurado).
2. Configurar as mesmas variáveis de ambiente do `.env.local` no painel da Vercel.
3. Domínio: `diagnostico.mudacao.com.br` — criar um **CNAME** apontando para `cname.vercel-dns.com` (ou o valor que a Vercel indicar ao adicionar o domínio customizado) e adicionar o domínio em Project Settings → Domains na Vercel.

### 6. Criar a sessão do evento

1. Acessar `/admin`, entrar com `ADMIN_PASSWORD`.
2. Criar uma sessão (slug sem espaços, ex. `sales-club-set-2026`) e título (aparece no telão).
3. Clicar em **Selecionar como ativa** — é essa sessão que `/` e `/live` vão usar.
4. Sessão fica **aberta** por padrão (aceita respostas). Fechar só quando quiser encerrar.

## Checklist de ensaio (fazer com 2+ dias de antecedência)

- [ ] Rodar com 8–10 pessoas do time respondendo ao mesmo tempo, telão projetado.
- [ ] Testar no wi-fi real do local do evento (é o maior risco — PRD seção 10).
- [ ] Testar `/live` em 1280×720 e num projetor 4:3, se for o caso.
- [ ] Confirmar que o e-mail chega (não spam) em Gmail e Outlook.
- [ ] Testar os atalhos de teclado no `/live`: `B` (blur de notas), `F` (fullscreen), `R` (recarregar).
- [ ] No `/admin`, criar uma sessão nova e marcá-la como ativa **antes de subir ao palco** (nunca reaproveitar sessão de ensaio).
- [ ] Rodar `Limpar sessões de teste` para tirar as sessões `teste-*` do banco antes do evento.
- [ ] Conferir no console do navegador que a chave `anon` não consegue ler a tabela `leads` (RLS).

## Decisões técnicas

- **Dados pessoais isolados**: `responses` é 100% anônima (sem nome/e-mail/whatsapp); `leads` guarda os dados pessoais 1:1 e não tem nenhuma policy de `select`/`insert` para `anon` — só o service role (rotas `/api`) acessa. Isso permite o telão e `/resultado/[id]` lerem `responses` direto com a chave anon, sem nunca expor dado pessoal (critério de aceite 8 do PRD).
- **Sessão ativa**: além de `is_open` (aceita respostas ou não), `sessions.is_active` marca qual sessão `/` e `/live` exibem — só uma pode estar ativa por vez (índice único parcial).
- **`hidden` no telão**: ocultar uma resposta no `/admin` remove a pessoa do telão por completo (contador, médias, ranking e nuvem) — não só da nuvem de palavras. O resultado individual dela em `/resultado/[id]` continua normal.
- **Realtime com fallback**: `/live` assina `postgres_changes` (INSERT/UPDATE) em `responses`; se o canal cair, ativa polling a cada 5s até reconectar.
- **Leitura lazy de env vars**: os clientes Supabase e o Resend só leem as variáveis de ambiente quando efetivamente usados (dentro de rotas/handlers), não no top-level do módulo — isso evita que a falta de credenciais quebre o build (`next build` não instancia esses clientes).
