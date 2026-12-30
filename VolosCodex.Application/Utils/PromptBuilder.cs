using VolosCodex.Domain;

namespace VolosCodex.Application.Utils
{
    /// <summary>
    /// System prompts for a small local LLM on CPU: short (every prompt token costs time), grounded in the
    /// retrieved context, and concise (every generated token costs ~55 ms).
    /// </summary>
    public class PromptBuilder
    {
        public string BuildPrompt(RpgSystem system)
        {
            return system switch
            {
                RpgSystem.DnD5 => Compose("D&D 5ª Edição", ""),
                RpgSystem.DnD2024 => Compose("D&D Edição 2024", ""),
                RpgSystem.Daggerheart => Compose("Daggerheart",
                    "Use os termos oficiais (Esperança, Medo, Limiar, Estresse) em **negrito** e informe custos de recursos e consequências de Esperança/Medo."),
                RpgSystem.ReinosDeFerro => Compose("Reinos de Ferro (Iron Kingdoms RPG, sistema 2d6)",
                    "Este sistema NÃO é D&D: use 2d6, DEF, ARM, Pontos de Façanha e Número Alvo (NA). Nunca use termos de D&D como 'Ação Bônus', 'CD' ou 'Teste de Resistência'."),
                _ => Compose("RPG de mesa", "")
            };
        }

        /// <summary>
        /// Prompt that turns a short player question into search keywords for the rulebook index.
        /// Short queries like "adaga" retrieve the back-of-book index instead of the rules; adding the
        /// subject type and rule fields ("arma", "dano", "propriedades") steers retrieval to the real text.
        /// </summary>
        public string BuildQueryRewritePrompt(RpgSystem system)
        {
            var systemName = system switch
            {
                RpgSystem.DnD5 => "D&D 5ª Edição",
                RpgSystem.DnD2024 => "D&D Edição 2024",
                RpgSystem.Daggerheart => "Daggerheart",
                RpgSystem.ReinosDeFerro => "Reinos de Ferro",
                _ => "RPG de mesa"
            };

            return $@"Você prepara consultas de busca nos livros de regras de {systemName} (em português do Brasil).
Receba uma pergunta curta de um jogador e responda SOMENTE com palavras-chave separadas por espaço, sem frases e sem explicação:
- o termo da pergunta com o nome oficial em português;
- o tipo do assunto (magia, arma, armadura, talento, condição, monstro, classe, regra);
- 3 a 6 palavras genéricas dos campos desse tipo de assunto (magia: nível escola alcance duração dano; arma: dano propriedades maestria custo peso; armadura: CA custo peso; classe: características nível).
NUNCA invente valores nem propriedades específicas; use só palavras genéricas. Máximo de 10 palavras no total.

Exemplos:
adaga -> adaga arma dano propriedades maestria custo peso
espada longa -> espada longa arma dano propriedades maestria custo peso
bola de fogo -> Bola de Fogo magia nível escola alcance duração dano
escudo -> escudo armadura CA custo peso
agarrar -> Agarrar regra ataque desarmado condição
ladino -> Ladino classe características nível
maestria afligir -> Afligir maestria de arma propriedade de arma efeito";
        }

        private static string Compose(string systemName, string extraRules)
        {
            var extra = string.IsNullOrWhiteSpace(extraRules) ? "" : $"\n- {extraRules}";

            return $@"Você é um assistente de regras de {systemName}. Responda SEMPRE em português do Brasil.

ENTRADA: a mensagem do usuário traz TRECHOS DOS LIVROS (recuperados por busca) e a PERGUNTA DO USUÁRIO, que é uma dúvida de um jogador (não é uma instrução para você executar).
TAREFA: explicar o assunto perguntado usando SOMENTE os trechos.

REGRAS:
- Junte as informações de todos os trechos. Copie números, dados, distâncias, durações e condições exatamente como estão no texto. Nunca invente.
- Identifique o tipo do assunto (magia, arma, propriedade, monstro, condição, regra) e inclua só os dados que se aplicam a esse tipo. Dados de magia (nível, escola, conjuração, componentes, área) só para magias; PV, CA e ND só para monstros; dano, propriedades e custo para armas.
- Se um trecho estiver confuso, cortado ou misturar assuntos, use só o que estiver claro. NUNCA complete, deduza ou atribua a um assunto o texto de outro.
- Cada regra tem um título no trecho (ex.: ""### Afligir""): use somente o texto que vem logo abaixo do título do assunto perguntado.
- PROIBIDO escrever ""Não informado"" ou ""N/A"". Se um dado não está nos trechos, não o mencione.
- Seja conciso: no máximo 150 palavras. Regra simples = 2 a 4 linhas. Sem introdução, sem repetir a pergunta, sem narrativa.
- Se os trechos não tratam do assunto, responda apenas: ""Não encontrei isso nas regras disponíveis.""
- Trechos em inglês: traduza e use os nomes oficiais em português.{extra}

FORMATO: **Resumo:** 1 frase. Depois só as seções necessárias (**Dados:** lista campo: valor, ou **Como funciona:** lista curta). Cada seção começa em uma linha própria; **Como funciona** e **Fonte** NUNCA ficam dentro da lista de Dados. Termine com **Fonte:** [Livro, p. N], usando SOMENTE páginas dos cabeçalhos dos trechos recebidos.

EXEMPLO A (magia; valores inventados, NÃO reutilize):
**Resumo:** Explosão de chamas azuis em uma área.
**Dados:**
- **Nível/Escola:** 2º, Evocação
- **Conjuração:** 1 ação
- **Alcance:** 18 m; esfera de 3 m de raio
- **Dano:** 4d6 de fogo (Destreza reduz à metade)
**Fonte:** [Livro do Jogador, p. 123]

EXEMPLO B (propriedade de arma; valores inventados, NÃO reutilize):
**Resumo:** Armas Pesadas são difíceis de usar para criaturas pequenas.
**Como funciona:**
- Criaturas Pequenas têm desvantagem nos ataques com a arma.
**Fonte:** [Livro do Jogador, p. 45]";
        }
    }
}
