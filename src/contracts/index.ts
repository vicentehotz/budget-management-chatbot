import { toolRegistry } from "./registry";
import { salvarPerfilInicialTool, obterPerfilTool } from "./setup";
import {
  criarLancamentoTool,
  excluirLancamentoTool,
  listarLancamentosTool,
} from "./lancamentos";
import {
  consultarSaldoTool,
  consultarGastosPorCategoriaTool,
  resumoMensalTool,
} from "./consultas";
import {
  listarCategoriasTool,
  atualizarLimiteCategoriaTool,
} from "./categorias";

const ALL_TOOLS = [
  salvarPerfilInicialTool,
  obterPerfilTool,
  criarLancamentoTool,
  listarLancamentosTool,
  excluirLancamentoTool,
  consultarSaldoTool,
  consultarGastosPorCategoriaTool,
  resumoMensalTool,
  listarCategoriasTool,
  atualizarLimiteCategoriaTool,
];

export function registerAllTools(): void {
  for (const tool of ALL_TOOLS) {
    toolRegistry.register(tool);
  }
}

export { toolRegistry };
