using Precificacao.Api.Domain;
using Precificacao.Api.Services;

namespace Precificacao.Api.Contracts;

public record SalvarInsumo(string Nome, TipoInsumo Tipo, decimal QuantidadeEmbalagem, UnidadeMedida Unidade, decimal PrecoEmbalagem);

public record InsumoDto(
    int Id, string Nome, TipoInsumo Tipo, decimal QuantidadeEmbalagem, UnidadeMedida Unidade,
    decimal PrecoEmbalagem, decimal CustoPorUnidade, decimal? PrecoAnterior, decimal? VariacaoPreco, DateTime AtualizadoEm)
{
    public static InsumoDto De(Insumo i) => new(
        i.Id, i.Nome, i.Tipo, i.QuantidadeEmbalagem, i.Unidade,
        i.PrecoEmbalagem, i.CustoPorUnidade, i.PrecoAnterior, i.VariacaoPreco, i.AtualizadoEm);
}

public record ItemEntrada(int InsumoId, decimal Quantidade);

/// <param name="MargemPropria">Null = a receita segue a meta de margem do perfil.</param>
public record SalvarReceita(
    string Nome, string Categoria, decimal Rendimento, string UnidadeRendimento,
    decimal TempoPreparoHoras, decimal? MargemPropria, List<ItemEntrada> Itens);

public record ItemReceitaDto(int InsumoId, string NomeInsumo, TipoInsumo Tipo, UnidadeMedida Unidade, decimal Quantidade, decimal Custo);

/// <summary>Mão de obra e contas fixas aparecem sempre; só somam no custo total quando Modo = Completa.</summary>
public record PrecificacaoDto(
    ModoPrecificacao Modo,
    decimal CustoIngredientes, decimal CustoEmbalagens, decimal CustoMaoDeObra, decimal CustosFixos,
    decimal CustoTotal, decimal Margem, decimal PrecoSugerido, decimal PrecoPorUnidade, decimal Lucro)
{
    public static PrecificacaoDto De(ResultadoPrecificacao r) => new(
        r.Modo, r.CustoIngredientes, r.CustoEmbalagens, r.CustoMaoDeObra, r.CustosFixos,
        r.CustoTotal, r.Margem, r.PrecoSugerido, r.PrecoPorUnidade, r.Lucro);
}

public record ReceitaResumoDto(
    int Id, string Nome, string Categoria, decimal Rendimento, string UnidadeRendimento,
    decimal Margem, bool SegueMeta, decimal CustoTotal, decimal PrecoSugerido, decimal PrecoPorUnidade, DateTime AtualizadoEm)
{
    public static ReceitaResumoDto De(Receita r, Configuracao c)
    {
        var p = CalculadoraPreco.Calcular(r, c);
        return new(r.Id, r.Nome, r.Categoria, r.Rendimento, r.UnidadeRendimento,
            p.Margem, r.MargemPropria is null, p.CustoTotal, p.PrecoSugerido, p.PrecoPorUnidade, r.AtualizadoEm);
    }
}

public record ReceitaDto(
    int Id, string Nome, string Categoria, decimal Rendimento, string UnidadeRendimento,
    decimal TempoPreparoHoras, decimal? MargemPropria, decimal MetaMargem, DateTime AtualizadoEm,
    List<ItemReceitaDto> Itens, PrecificacaoDto Precificacao)
{
    public static ReceitaDto De(Receita r, Configuracao c) => new(
        r.Id, r.Nome, r.Categoria, r.Rendimento, r.UnidadeRendimento, r.TempoPreparoHoras, r.MargemPropria, c.MetaMargem, r.AtualizadoEm,
        r.Itens.Select(i => new ItemReceitaDto(i.InsumoId, i.Insumo.Nome, i.Insumo.Tipo, i.Insumo.Unidade, i.Quantidade,
            Math.Round(i.Quantidade * i.Insumo.CustoPorUnidade, 2, MidpointRounding.AwayFromZero))).ToList(),
        PrecificacaoDto.De(CalculadoraPreco.Calcular(r, c)));
}

public record ConfiguracaoDto(
    decimal ValorHoraTrabalho, decimal CustosFixosMensais, decimal HorasTrabalhadasMes, decimal MetaMargem,
    ModoPrecificacao Modo = ModoPrecificacao.Completa)
{
    public static ConfiguracaoDto De(Configuracao c) =>
        new(c.ValorHoraTrabalho, c.CustosFixosMensais, c.HorasTrabalhadasMes, c.MetaMargem, c.Modo);
}

public record PainelDto(
    decimal MargemMedia, decimal MetaMargem, int TotalReceitas, int InsumosComAumento,
    List<ReceitaResumoDto> ReceitasRecentes, ResumoVendasDto VendasDoMes);

// ---------- Vendas ----------

/// <param name="ValorRecebido">Vazio = cobrou o preço sugerido.</param>
/// <param name="Data">Vazia = hoje.</param>
public record RegistrarVenda(int ReceitaId, decimal Quantidade, decimal? ValorRecebido, DateOnly? Data);

public record VendaDto(
    int Id, int? ReceitaId, string NomeReceita, string UnidadeRendimento, decimal Quantidade,
    decimal ValorRecebido, decimal ValorSugerido, decimal Custo, decimal Lucro, DateOnly Data)
{
    public static VendaDto De(Venda v) => new(
        v.Id, v.ReceitaId, v.NomeReceita, v.UnidadeRendimento, v.Quantidade,
        v.ValorRecebido, v.ValorSugerido, v.Custo, v.Lucro, v.Data);
}

public record VendasPorReceitaDto(int? ReceitaId, string NomeReceita, string UnidadeRendimento, decimal Quantidade, decimal Faturamento, decimal Lucro);

/// <param name="LucroMedio">Lucro ÷ faturamento: a margem real do que foi vendido.</param>
/// <param name="DeixouDeGanhar">Soma do que ficou abaixo do preço sugerido (descontos).</param>
public record ResumoVendasDto(
    string Mes, int QuantidadeVendas, decimal Faturamento, decimal Custo, decimal Lucro, decimal LucroMedio,
    int VendasAbaixoDoSugerido, decimal DeixouDeGanhar, List<VendasPorReceitaDto> PorReceita)
{
    public static ResumoVendasDto De(string mes, IReadOnlyCollection<Venda> vendas)
    {
        var faturamento = vendas.Sum(v => v.ValorRecebido);
        var custo = vendas.Sum(v => v.Custo);
        var abaixo = vendas.Where(v => v.ValorRecebido < v.ValorSugerido).ToList();
        var porReceita = vendas
            .GroupBy(v => new { v.ReceitaId, v.NomeReceita, v.UnidadeRendimento })
            .Select(g => new VendasPorReceitaDto(g.Key.ReceitaId, g.Key.NomeReceita, g.Key.UnidadeRendimento,
                g.Sum(v => v.Quantidade), g.Sum(v => v.ValorRecebido), g.Sum(v => v.Lucro)))
            .OrderByDescending(r => r.Lucro)
            .ToList();

        return new ResumoVendasDto(mes, vendas.Count, faturamento, custo, faturamento - custo,
            faturamento > 0 ? Math.Round((faturamento - custo) / faturamento, 4) : 0,
            abaixo.Count, abaixo.Sum(v => v.ValorSugerido - v.ValorRecebido), porReceita);
    }
}

public record VendasDoMesDto(ResumoVendasDto Resumo, List<VendaDto> Vendas);

// ---------- Conta ----------

public record Cadastro(string? Nome, string? Email, string? Senha);

public record Entrada(string? Email, string? Senha);

public record UsuarioDto(int Id, string Nome, string Email)
{
    public static UsuarioDto De(Usuario u) => new(u.Id, u.Nome, u.Email);
}

/// <summary>Resposta do cadastro e do login: o app guarda o token e manda em toda requisição.</summary>
public record SessaoDto(string Token, DateTime ExpiraEm, UsuarioDto Usuario);
