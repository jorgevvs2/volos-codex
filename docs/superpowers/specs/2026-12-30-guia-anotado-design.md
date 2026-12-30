# Volo's Codex: redesign "guia anotado"

Status: aprovado em 2026-12-30.

**Intenção.** Dar ao front uma identidade própria: Volo escreve guias de viagem, então o site é o livro dele, com anotações na margem.

**Abordagens.** (1) Novo tema sobre o MUI atual e telas remontadas: escolhida, preserva formulários e lógica. (2) Migrar para daisyUI ou shadcn: descartada, refaz todos os formulários sem ganho visual. (3) Só trocar as cores: descartada, mantém os layouts genéricos.

**Cores (claro / escuro).** Capa `#173A38` / `#0C2221`; página `#E6EAE3` / `#122E2C`; carmim para ações `#A82349`; latão para destaques `#E0A93B`; azul-tinta para perguntas `#2F4F9E` / `#9DB8F5`.

**Letras.** Grenze Gotisch só em títulos; Alegreya Sans no resto. Nada em maiúsculas forçadas.

**Telas**
- Início: campo de pergunta na página; enviar abre `/chat` com uma conversa nova e a resposta.
- Conversa: pergunta na margem, resposta na página; no celular, pergunta acima.
- Campanhas: capas com imagem ou inicial; sessões como capítulos numerados, mais recente primeiro; destaques ao lado.
- Celular: navegação sempre visível e todas as páginas com rolagem.

**Fora do escopo.** API, login, idiomas, back-end. O chat consulta hoje um único sistema (`sistema: 0`); os textos não devem prometer mais que isso.
