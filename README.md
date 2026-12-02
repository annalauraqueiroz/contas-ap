# Nós & Contas — MVP PWA (iOS, Android e Desktop)

Aplicativo web instalável (PWA) pensado para **controle financeiro pessoal + divisão inteligente de contas da casa** (para casais, roommates ou uso individual).

## Principais recursos

- **100% configurável por usuário:** nome do titular, modo individual ou compartilhado (com nome da outra pessoa), renda mensal base e gestão livre de cartões de crédito e contas fixas.
- **Virada do mês inteligente:** configure o dia do salário, se as contas vencem no mês seguinte e o dia de fechamento dos cartões — alternância em 1 toque entre **Fatura aberta (quanto posso gastar)** e **Contas a pagar (dar check no que já foi pago)**.
- **Divisão e encontro de contas:** calcula automaticamente o **Pix único líquido** do mês, acompanha prestações compartilhadas com data de início/término (inclusive compras no cartão da outra pessoa) e gera resumo pronto para WhatsApp.
- **Pronto para nuvem e escala:** arquitetura local-first com sincronização opcional em tempo real via Supabase.

## Rodar localmente

```powershell
cd app
npm install
npm run dev
```

## Publicar (HTTPS para iOS/Android)

- Build: `npm run build` · Saída: `dist` (compatível com Vercel, Netlify ou Cloudflare Pages).
- Para sincronização na nuvem, execute `supabase/schema.sql` no SQL Editor do Supabase e informe URL + Anon Key em **Planilha → Ajustes & Nuvem** (ou nas variáveis `.env`).
