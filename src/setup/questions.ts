export const SETUP_WELCOME =
  "Olá! Sou seu assistente de controle financeiro.\n\n" +
  "Vou configurar seu perfil inicial. Primeiro, qual é sua *renda mensal*?\n\n" +
  "Exemplos: 3500 | 3.500,00 | R$ 3.500";

export const SETUP_RENDA_INVALID =
  "Não consegui entender o valor. Informe sua renda mensal (ex: 3500 ou R$ 3.500,00).";

export function setupCategoryPrompt(categoryName: string): string {
  return `Quanto quer reservar para *${categoryName}* este mês?\n(Digite \`pular\` para R$ 0,00)`;
}

export const SETUP_LIMITE_INVALID =
  "Valor inválido. Informe um número (ex: 800) ou digite `pular`.";

export function setupSummary(
  renda: number,
  categorias: Array<{ nome: string; limiteMensal: number }>
): string {
  const totalLimites = categorias.reduce((sum, c) => sum + c.limiteMensal, 0);
  const lines = categorias.map((c) => {
    const pct = renda > 0 ? Math.round((c.limiteMensal / renda) * 100) : 0;
    return `• ${c.nome}: R$ ${c.limiteMensal.toFixed(2).replace(".", ",")} (${pct}%)`;
  });

  let warning = "";
  if (totalLimites > renda) {
    warning =
      "\n\n⚠️ Atenção: a soma dos limites excede sua renda. Isso é permitido, mas fique atento.";
  }

  return (
    "*Resumo do seu perfil:*\n\n" +
    `Renda mensal: R$ ${renda.toFixed(2).replace(".", ",")}\n\n` +
    "*Limites por categoria:*\n" +
    lines.join("\n") +
    warning +
    "\n\nConfirma? Responda *sim* para salvar ou *corrigir* para recomeçar."
  );
}

export const SETUP_SAVED =
  "Perfil configurado com sucesso! Agora você pode registrar gastos e consultar saldos.\n\n" +
  "Exemplos:\n" +
  "• gastei 45 no mercado\n" +
  "• saldo\n" +
  "• quanto gastei em lazer?";

export const SETUP_CORRECTION = "Ok, vamos recomeçar. Qual é sua *renda mensal*?";

export const SETUP_CONFIRM_INVALID = "Responda *sim* para confirmar ou *corrigir* para recomeçar.";
