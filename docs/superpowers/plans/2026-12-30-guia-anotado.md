# Guia anotado: plano de implementação

**Spec:** `docs/superpowers/specs/2026-12-30-guia-anotado-design.md`. Execução nativa, na mesma sessão, sem commits automáticos.

1. **Tema e moldura:** `theme.ts` (`palette.codex`), `index.html`, `App.tsx`, `Header.tsx`, `LanguageSwitcher.tsx`. Remover `Header.css` e `ChatWindow.css`, que ninguém importa.
2. **Conversa:** `chatEntries.ts` com `groupEntries(messages)` (teste em `chatEntries.test.ts`), `ChatWindow.tsx`, `BotResponse.tsx`, `ChatHistorySidebar.tsx`.
3. **Início:** `Home.tsx` navega para `/chat` com `state.question` (teste em `Home.test.tsx`).
4. **Campanhas:** `CampaignCover.tsx`, `EmptyState.tsx`, `CampaignTrackPage.tsx`, `CampaignDetailsPage.tsx`, `SessionDetailsPage.tsx`.
5. **Verificação:** testes, `tsc`, build, e telas em 1280 e 375 px, claro e escuro.

**Atenção:** recarregar `/chat` não pode reenviar a pergunta do início; a última conversa local não pode sobrescrevê-la; resposta sem pergunta anterior ainda aparece; campanha sem imagem; usuário sem login em todas as rotas.
