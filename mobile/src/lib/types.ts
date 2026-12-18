// Espelha os contratos da API (api/Contracts/Dtos.cs).

export type TipoInsumo = 'Ingrediente' | 'Embalagem';
export type UnidadeMedida = 'Grama' | 'Mililitro' | 'Unidade';
/** Completa: insumos + hora de trabalho + contas fixas. Parcial: só ingredientes e embalagens. */
export type ModoPrecificacao = 'Completa' | 'Parcial';

export type Insumo = {
  id: number;
  nome: string;
  tipo: TipoInsumo;
  quantidadeEmbalagem: number;
  unidade: UnidadeMedida;
  precoEmbalagem: number;
  custoPorUnidade: number;
  precoAnterior: number | null;
  variacaoPreco: number | null;
  atualizadoEm: string;
};

export type SalvarInsumo = Pick<Insumo, 'nome' | 'tipo' | 'quantidadeEmbalagem' | 'unidade' | 'precoEmbalagem'>;

export type Precificacao = {
  /** Mão de obra e contas fixas vêm sempre; só somam no custoTotal quando modo = Completa. */
  modo: ModoPrecificacao;
  custoIngredientes: number;
  custoEmbalagens: number;
  custoMaoDeObra: number;
  custosFixos: number;
  custoTotal: number;
  margem: number;
  precoSugerido: number;
  precoPorUnidade: number;
  lucro: number;
};

export type ReceitaResumo = {
  id: number;
  nome: string;
  categoria: string;
  rendimento: number;
  unidadeRendimento: string;
  margem: number;
  /** true = usa a meta do perfil; false = margem ajustada só nesta receita. */
  segueMeta: boolean;
  custoTotal: number;
  precoSugerido: number;
  precoPorUnidade: number;
  atualizadoEm: string;
};

export type ItemReceita = {
  insumoId: number;
  nomeInsumo: string;
  tipo: TipoInsumo;
  unidade: UnidadeMedida;
  quantidade: number;
  custo: number;
};

export type Receita = {
  id: number;
  nome: string;
  categoria: string;
  rendimento: number;
  unidadeRendimento: string;
  tempoPreparoHoras: number;
  /** null = segue a meta do perfil. */
  margemPropria: number | null;
  metaMargem: number;
  atualizadoEm: string;
  itens: ItemReceita[];
  precificacao: Precificacao;
};

export type SalvarReceita = {
  nome: string;
  categoria: string;
  rendimento: number;
  unidadeRendimento: string;
  tempoPreparoHoras: number;
  /** null = segue a meta do perfil. */
  margemPropria: number | null;
  itens: { insumoId: number; quantidade: number }[];
};

export type Configuracao = {
  valorHoraTrabalho: number;
  custosFixosMensais: number;
  horasTrabalhadasMes: number;
  metaMargem: number;
  modo: ModoPrecificacao;
};

export type Painel = {
  margemMedia: number;
  metaMargem: number;
  totalReceitas: number;
  insumosComAumento: number;
  receitasRecentes: ReceitaResumo[];
  vendasDoMes: ResumoVendas;
};

/** Venda já feita. Custo e sugerido são os do dia da venda e não mudam depois. */
export type Venda = {
  id: number;
  receitaId: number | null;
  nomeReceita: string;
  unidadeRendimento: string;
  quantidade: number;
  valorRecebido: number;
  valorSugerido: number;
  custo: number;
  lucro: number;
  /** AAAA-MM-DD */
  data: string;
};

export type RegistrarVenda = {
  receitaId: number;
  quantidade: number;
  /** null = cobrou o preço sugerido. */
  valorRecebido: number | null;
  /** AAAA-MM-DD; null = hoje. */
  data: string | null;
};

export type VendasPorReceita = {
  receitaId: number | null;
  nomeReceita: string;
  unidadeRendimento: string;
  quantidade: number;
  faturamento: number;
  lucro: number;
};

export type ResumoVendas = {
  /** AAAA-MM */
  mes: string;
  quantidadeVendas: number;
  faturamento: number;
  custo: number;
  lucro: number;
  /** lucro ÷ faturamento */
  lucroMedio: number;
  vendasAbaixoDoSugerido: number;
  deixouDeGanhar: number;
  porReceita: VendasPorReceita[];
};

export type VendasDoMes = { resumo: ResumoVendas; vendas: Venda[] };

export type Usuario = { id: number; nome: string; email: string };

/** O que a API devolve no cadastro e no login. */
export type Sessao = { token: string; expiraEm: string; usuario: Usuario };
