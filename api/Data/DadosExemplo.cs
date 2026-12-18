using Microsoft.EntityFrameworkCore;
using Precificacao.Api.Domain;

namespace Precificacao.Api.Data;

/// <summary>Dados de exemplo para desenvolvimento, iguais aos do design aprovado.</summary>
public static class DadosExemplo
{
    public static async Task PopularAsync(PrecificacaoDb db)
    {
        // Sem dona: a primeira conta criada fica com estes dados (veja Conta.CadastrarAsync).
        if (db.Insumos.IgnoreQueryFilters().Any()) return;

        db.Configuracoes.Add(new Configuracao { ValorHoraTrabalho = 15, CustosFixosMensais = 640, HorasTrabalhadasMes = 160, MetaMargem = 0.50m });

        Insumo I(string nome, TipoInsumo tipo, decimal qtd, UnidadeMedida un, decimal preco, decimal? anterior = null) =>
            new() { Nome = nome, Tipo = tipo, QuantidadeEmbalagem = qtd, Unidade = un, PrecoEmbalagem = preco, PrecoAnterior = anterior };

        var chocolate = I("Chocolate 50% cacau", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 54.90m, 49.00m);
        var leiteCond = I("Leite condensado", TipoInsumo.Ingrediente, 395, UnidadeMedida.Grama, 8.90m, 8.40m);
        var creme = I("Creme de leite", TipoInsumo.Ingrediente, 200, UnidadeMedida.Grama, 4.50m);
        var manteiga = I("Manteiga sem sal", TipoInsumo.Ingrediente, 500, UnidadeMedida.Grama, 29.90m);
        var morango = I("Morango", TipoInsumo.Ingrediente, 250, UnidadeMedida.Grama, 9.90m);
        var farinha = I("Farinha de trigo", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 6.49m);
        var ovos = I("Ovos", TipoInsumo.Ingrediente, 12, UnidadeMedida.Unidade, 13.20m);
        var acucar = I("Açúcar", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 5.29m);
        var caixaBolo = I("Caixa para bolo 20 cm", TipoInsumo.Embalagem, 1, UnidadeMedida.Unidade, 6.50m);
        var forminha = I("Forminha nº 4", TipoInsumo.Embalagem, 100, UnidadeMedida.Unidade, 8.00m);
        var saquinho = I("Saquinho com laço", TipoInsumo.Embalagem, 50, UnidadeMedida.Unidade, 15.00m);
        db.Insumos.AddRange(chocolate, leiteCond, creme, manteiga, morango, farinha, ovos, acucar, caixaBolo, forminha, saquinho);

        ItemReceita Item(Insumo i, decimal q) => new() { Insumo = i, Quantidade = q };

        db.Receitas.AddRange(
            new Receita
            {
                Nome = "Bolo de brigadeiro", Categoria = "Bolos", Rendimento = 20, UnidadeRendimento = "fatias", TempoPreparoHoras = 2,
                Itens = [Item(chocolate, 300), Item(leiteCond, 790), Item(creme, 200), Item(farinha, 300), Item(ovos, 4), Item(acucar, 250), Item(manteiga, 50), Item(caixaBolo, 1)],
            },
            new Receita
            {
                Nome = "Brownie recheado", Categoria = "Brownies", Rendimento = 12, UnidadeRendimento = "unidades", TempoPreparoHoras = 1.5m,
                Itens = [Item(chocolate, 400), Item(manteiga, 200), Item(acucar, 300), Item(ovos, 4), Item(farinha, 120), Item(leiteCond, 395), Item(saquinho, 12)],
            },
            new Receita
            {
                Nome = "Bombom de morango", Categoria = "Doces finos", Rendimento = 20, UnidadeRendimento = "unidades", TempoPreparoHoras = 2,
                Itens = [Item(morango, 500), Item(leiteCond, 790), Item(chocolate, 400), Item(manteiga, 20), Item(forminha, 20)],
            },
            new Receita
            {
                Nome = "Brigadeiro gourmet", Categoria = "Doces finos", Rendimento = 30, UnidadeRendimento = "unidades", TempoPreparoHoras = 1.5m, MargemPropria = 0.56m, // ajustada só nesta receita
                Itens = [Item(leiteCond, 790), Item(chocolate, 150), Item(manteiga, 30), Item(creme, 100), Item(forminha, 30)],
            });

        await db.SaveChangesAsync();
    }
}
