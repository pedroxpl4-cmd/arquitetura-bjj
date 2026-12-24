# Como Publicar o Site Grátis (Celular + PC)

Esta pasta (`site_bjj_tatico/`) é **100% estática** (HTML5 + CSS3 + JS puro, sem build). Você tem 3 jeitos gratuitos e rápidos de colocar no ar com HTTPS — e o player do YouTube funciona perfeitamente no celular na academia.

---

## Opção 1 — Netlify Drop (Mais Rápida · 30 segundos)
1. Acesse [app.netlify.com/drop](https://app.netlify.com/drop) (crie uma conta gratuita se pedir).
2. Arraste a pasta **`site_bjj_tatico`** inteira para a área de upload.
3. Em poucos segundos você recebe um link HTTPS público (ex.: `https://arquitetura-bjj.netlify.app`).
4. Abra esse link no celular e clique em **Adicionar à Tela Inicial** para usar como aplicativo!

## Opção 2 — GitHub Pages (Permanente e fácil de atualizar)
1. Crie um repositório no GitHub (ex.: `arquitetura-bjj`).
2. Suba todos os arquivos de dentro de `site_bjj_tatico/` (incluindo a pasta `img/`).
3. Vá em **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `/ (root)`)** e salve.
4. Seu site ficará online em `https://SEU_USUARIO.github.io/arquitetura-bjj/`.

## Opção 3 — Vercel
1. Acesse [vercel.com](https://vercel.com) e clique em **Add New → Project**.
2. Conecte o repositório do GitHub (ou use Vercel CLI dentro da pasta).
3. Framework Preset: **Other** (zero comando de build) → clique em **Deploy**.

---

## Usar Localmente no PC (com Player YouTube 100% ativo)
Basta dar **dois cliques** em **`abrir_local.bat`**. Ele sobe um servidor local em `http://localhost:8080` e abre o site no navegador automaticamente.

> **Dica de sincronização PC ↔ Celular:** Como o progresso do Arsenal, Checklist e Diário ficam salvos no `localStorage` do navegador, use os botões **Exportar Backup JSON** e **Importar JSON** (na aba **Dicas de Treino → Diário Pós-Treino**) para levar seu histórico entre computador e celular quando quiser.

> **Como adicionar novas posições e imagens depois:** Basta colocar a imagem nova dentro de `img/` e pedir para eu adicionar o item em `data.js` (e subir novamente a pasta atualizada no Netlify/GitHub).
