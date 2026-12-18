namespace Precificacao.Api.Domain;

/// <summary>Conta de uma confeiteira. Cada uma vê só os próprios insumos, receitas, vendas e configuração.</summary>
public class Usuario
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";

    /// <summary>Sempre em minúsculas, sem espaços nas pontas.</summary>
    public string Email { get; set; } = "";
    public string SenhaHash { get; set; } = "";
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
}

/// <summary>Registro que pertence a uma confeiteira. O banco preenche e filtra a dona automaticamente.</summary>
public interface IDaConfeiteira
{
    int? UsuarioId { get; set; }
}

public enum TipoInsumo { Ingrediente, Embalagem }

public enum UnidadeMedida { Grama, Mililitro, Unidade }

/// <summary>Ingrediente ou embalagem comprado pela confeiteira.</summary>
public class Insumo : IDaConfeiteira
{
    public int Id { get; set; }
    public int? UsuarioId { get; set; }
    public string Nome { get; set; } = "";
    public TipoInsumo Tipo { get; set; }

    /// <summary>Quanto vem na embalagem comprada (ex.: 395 g, 1 unidade).</summary>
    public decimal QuantidadeEmbalagem { get; set; }
    public UnidadeMedida Unidade { get; set; }
    public decimal PrecoEmbalagem { get; set; }
    public decimal? PrecoAnterior { get; set; }
    public DateTime AtualizadoEm { get; set; } = DateTime.UtcNow;

    /// <summary>Preço de 1 g, 1 ml ou 1 unidade.</summary>
    public decimal CustoPorUnidade => QuantidadeEmbalagem > 0 ? PrecoEmbalagem / QuantidadeEmbalagem : 0;

    /// <summary>Variação desde o preço anterior (0,12 = subiu 12%).</summary>
    public decimal? VariacaoPreco => PrecoAnterior is > 0
        ? Math.Round(PrecoEmbalagem / PrecoAnterior.Value - 1, 4)
        : null;

    public void AtualizarPreco(decimal novoPreco)
    {
        if (novoPreco == PrecoEmbalagem) return;
        PrecoAnterior = PrecoEmbalagem;
        PrecoEmbalagem = novoPreco;
        AtualizadoEm = DateTime.UtcNow;
    }
}

public class Receita : IDaConfeiteira
{
    public int Id { get; set; }
    public int? UsuarioId { get; set; }
    public string Nome { get; set; } = "";
    public string Categoria { get; set; } = "";

    /// <summary>Quantas porções a receita rende.</summary>
    public decimal Rendimento { get; set; } = 1;

    /// <summary>Nome da porção: fatias, unidades, potes…</summary>
    public string UnidadeRendimento { get; set; } = "unidades";
    public decimal TempoPreparoHoras { get; set; }

    /// <summary>
    /// Margem ajustada só para esta receita (0,40 = 40% do preço de venda).
    /// Vazia (null) = segue a meta de margem do perfil e acompanha qualquer mudança nela.
    /// </summary>
    public decimal? MargemPropria { get; set; }

    public decimal MargemEfetiva(Configuracao config) => MargemPropria ?? config.MetaMargem;
    public DateTime AtualizadoEm { get; set; } = DateTime.UtcNow;
    public List<ItemReceita> Itens { get; set; } = [];
}

public class ItemReceita
{
    public int Id { get; set; }
    public int ReceitaId { get; set; }
    public int InsumoId { get; set; }
    public Insumo Insumo { get; set; } = null!;

    /// <summary>Quantidade usada, na mesma unidade do insumo.</summary>
    public decimal Quantidade { get; set; }
}

/// <summary>
/// Completa: insumos + hora de trabalho + parte das contas fixas (luz, gás, água…).
/// Parcial: só o que vai no doce (ingredientes e embalagens), para quem não quer cobrar o resto.
/// </summary>
public enum ModoPrecificacao { Completa, Parcial }

/// <summary>Dados do negócio usados em todas as precificações (um registro por confeiteira).</summary>
public class Configuracao : IDaConfeiteira
{
    public int Id { get; set; }
    public int? UsuarioId { get; set; }
    public decimal ValorHoraTrabalho { get; set; }
    public decimal CustosFixosMensais { get; set; }
    public decimal HorasTrabalhadasMes { get; set; }
    public decimal MetaMargem { get; set; } = 0.50m;
    public ModoPrecificacao Modo { get; set; } = ModoPrecificacao.Completa;

    public decimal CustoFixoPorHora => HorasTrabalhadasMes > 0 ? CustosFixosMensais / HorasTrabalhadasMes : 0;
}

/// <summary>
/// Uma venda já feita. Guarda o preço e o custo do dia: se um insumo subir depois,
/// o lucro das vendas antigas não muda. Se a receita for apagada, a venda continua no histórico.
/// </summary>
public class Venda : IDaConfeiteira
{
    public int Id { get; set; }
    public int? UsuarioId { get; set; }
    public int? ReceitaId { get; set; }
    public string NomeReceita { get; set; } = "";
    public string UnidadeRendimento { get; set; } = "unidades";

    /// <summary>Em porções da receita: fatias, unidades… (1 bolo de 20 fatias = 20).</summary>
    public decimal Quantidade { get; set; }

    /// <summary>Quanto a confeiteira recebeu de verdade pela venda toda.</summary>
    public decimal ValorRecebido { get; set; }

    /// <summary>Preço sugerido pelo app para essa quantidade, no dia da venda.</summary>
    public decimal ValorSugerido { get; set; }

    /// <summary>Custo dessa quantidade no dia da venda (na forma de precificar escolhida no perfil).</summary>
    public decimal Custo { get; set; }

    public DateOnly Data { get; set; }
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;

    public decimal Lucro => ValorRecebido - Custo;
}
