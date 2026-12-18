using Microsoft.EntityFrameworkCore;
using Precificacao.Api.Contracts;
using Precificacao.Api.Data;
using Precificacao.Api.Domain;
using Precificacao.Api.Services;

namespace Precificacao.Api.Endpoints;

public static class Endpoints
{
    public static void MapPrecificacao(this IEndpointRouteBuilder app)
    {
        app.MapGroup("/api/conta").WithTags("Conta").RequireAuthorization().MapConta();

        // Todo o resto exige login: cada confeiteira só lê e altera os próprios dados.
        var api = app.MapGroup("/api").RequireAuthorization();
        MapInsumos(api.MapGroup("/insumos").WithTags("Insumos"));
        MapReceitas(api.MapGroup("/receitas").WithTags("Receitas"));
        MapConfiguracao(api.MapGroup("/configuracao").WithTags("Configuração"));
        MapVendas(api.MapGroup("/vendas").WithTags("Vendas"));
        api.MapGet("/painel", ObterPainel).WithTags("Painel");
    }

    // ---------- Insumos ----------

    private static void MapInsumos(RouteGroupBuilder g)
    {
        g.MapGet("/", async (PrecificacaoDb db) =>
            (await db.Insumos.AsNoTracking().OrderBy(i => i.Nome).ToListAsync()).Select(InsumoDto.De));

        g.MapGet("/{id:int}", async (int id, PrecificacaoDb db) =>
            await db.Insumos.FindAsync(id) is { } i ? Results.Ok(InsumoDto.De(i)) : Results.NotFound());

        g.MapPost("/", async (SalvarInsumo dados, PrecificacaoDb db) =>
        {
            if (Validar(dados) is { } erros) return Results.ValidationProblem(erros);
            var insumo = new Insumo
            {
                Nome = dados.Nome.Trim(), Tipo = dados.Tipo, QuantidadeEmbalagem = dados.QuantidadeEmbalagem,
                Unidade = dados.Unidade, PrecoEmbalagem = dados.PrecoEmbalagem,
            };
            db.Insumos.Add(insumo);
            await db.SaveChangesAsync();
            return Results.Created($"/api/insumos/{insumo.Id}", InsumoDto.De(insumo));
        });

        g.MapPut("/{id:int}", async (int id, SalvarInsumo dados, PrecificacaoDb db) =>
        {
            if (Validar(dados) is { } erros) return Results.ValidationProblem(erros);
            if (await db.Insumos.FindAsync(id) is not { } insumo) return Results.NotFound();
            insumo.Nome = dados.Nome.Trim();
            insumo.Tipo = dados.Tipo;
            insumo.QuantidadeEmbalagem = dados.QuantidadeEmbalagem;
            insumo.Unidade = dados.Unidade;
            insumo.AtualizarPreco(dados.PrecoEmbalagem);
            await db.SaveChangesAsync();
            return Results.Ok(InsumoDto.De(insumo));
        });

        g.MapDelete("/{id:int}", async (int id, PrecificacaoDb db) =>
        {
            if (await db.Insumos.FindAsync(id) is not { } insumo) return Results.NotFound();
            if (await db.ItensReceita.AnyAsync(i => i.InsumoId == id))
                return Results.Problem("Este insumo está em uso em uma ou mais receitas.", statusCode: StatusCodes.Status409Conflict);
            db.Insumos.Remove(insumo);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static Dictionary<string, string[]>? Validar(SalvarInsumo d)
    {
        var erros = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(d.Nome)) erros["nome"] = ["Informe o nome."];
        if (d.QuantidadeEmbalagem <= 0) erros["quantidadeEmbalagem"] = ["A quantidade da embalagem deve ser maior que zero."];
        if (d.PrecoEmbalagem < 0) erros["precoEmbalagem"] = ["O preço não pode ser negativo."];
        return erros.Count > 0 ? erros : null;
    }

    // ---------- Receitas ----------

    private static void MapReceitas(RouteGroupBuilder g)
    {
        g.MapGet("/", async (PrecificacaoDb db) =>
        {
            var config = await db.ObterConfiguracaoAsync();
            var receitas = await db.Receitas.AsNoTracking().Include(r => r.Itens).ThenInclude(i => i.Insumo).OrderBy(r => r.Nome).ToListAsync();
            return receitas.Select(r => ReceitaResumoDto.De(r, config));
        });

        g.MapGet("/{id:int}", async (int id, PrecificacaoDb db) =>
            await db.ObterReceitaAsync(id) is { } r ? Results.Ok(ReceitaDto.De(r, await db.ObterConfiguracaoAsync())) : Results.NotFound());

        // ?modo=Completa|Parcial simula a outra forma de precificar sem mudar a configuração.
        g.MapGet("/{id:int}/precificacao", async (int id, decimal? margem, ModoPrecificacao? modo, PrecificacaoDb db) =>
        {
            if (margem is < 0 or > CalculadoraPreco.MargemMaxima)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["margem"] = ["A margem deve ficar entre 0 e 0,95."] });
            if (await db.ObterReceitaAsync(id) is not { } receita) return Results.NotFound();
            return Results.Ok(PrecificacaoDto.De(CalculadoraPreco.Calcular(receita, await db.ObterConfiguracaoAsync(), margem, modo)));
        });

        g.MapPost("/", async (SalvarReceita dados, PrecificacaoDb db) =>
        {
            var receita = new Receita();
            if (await Aplicar(dados, receita, db) is { } erros) return Results.ValidationProblem(erros);
            db.Receitas.Add(receita);
            await db.SaveChangesAsync();
            return Results.Created($"/api/receitas/{receita.Id}", ReceitaDto.De(receita, await db.ObterConfiguracaoAsync()));
        });

        g.MapPut("/{id:int}", async (int id, SalvarReceita dados, PrecificacaoDb db) =>
        {
            if (await db.ObterReceitaAsync(id) is not { } receita) return Results.NotFound();
            if (await Aplicar(dados, receita, db) is { } erros) return Results.ValidationProblem(erros);
            await db.SaveChangesAsync();
            return Results.Ok(ReceitaDto.De(receita, await db.ObterConfiguracaoAsync()));
        });

        g.MapDelete("/{id:int}", async (int id, PrecificacaoDb db) =>
        {
            if (await db.Receitas.FindAsync(id) is not { } receita) return Results.NotFound();
            db.Receitas.Remove(receita);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static async Task<Dictionary<string, string[]>?> Aplicar(SalvarReceita d, Receita receita, PrecificacaoDb db)
    {
        var erros = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(d.Nome)) erros["nome"] = ["Informe o nome."];
        if (d.Rendimento <= 0) erros["rendimento"] = ["O rendimento deve ser maior que zero."];
        if (d.TempoPreparoHoras < 0) erros["tempoPreparoHoras"] = ["O tempo de preparo não pode ser negativo."];
        if (d.MargemPropria is < 0 or > CalculadoraPreco.MargemMaxima) erros["margemPropria"] = ["A margem deve ficar entre 0 e 0,95."];
        var itens = d.Itens ?? [];
        if (itens.Any(i => i.Quantidade <= 0)) erros["itens"] = ["Toda quantidade deve ser maior que zero."];

        var ids = itens.Select(i => i.InsumoId).Distinct().ToList();
        var insumos = await db.Insumos.Where(i => ids.Contains(i.Id)).ToDictionaryAsync(i => i.Id);
        if (insumos.Count != ids.Count) erros["itens"] = ["Um ou mais insumos não existem."];
        if (erros.Count > 0) return erros;

        receita.Nome = d.Nome.Trim();
        receita.Categoria = d.Categoria?.Trim() ?? "";
        receita.Rendimento = d.Rendimento;
        receita.UnidadeRendimento = string.IsNullOrWhiteSpace(d.UnidadeRendimento) ? "unidades" : d.UnidadeRendimento.Trim();
        receita.TempoPreparoHoras = d.TempoPreparoHoras;
        receita.MargemPropria = d.MargemPropria;
        receita.AtualizadoEm = DateTime.UtcNow;
        receita.Itens.Clear();
        receita.Itens.AddRange(itens.Select(i => new ItemReceita { InsumoId = i.InsumoId, Insumo = insumos[i.InsumoId], Quantidade = i.Quantidade }));
        return null;
    }

    // ---------- Vendas ----------

    private static void MapVendas(RouteGroupBuilder g)
    {
        // ?mes=2026-12 (padrão: mês atual). Traz o resumo e a lista, da venda mais recente para a mais antiga.
        g.MapGet("/", async (string? mes, PrecificacaoDb db) =>
        {
            if (!TentarLerMes(mes, out var inicio))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["mes"] = ["Use o formato AAAA-MM, ex.: 2026-12."] });
            var vendas = await VendasDoMes(db, inicio);
            return Results.Ok(new VendasDoMesDto(ResumoVendasDto.De(inicio.ToString("yyyy-MM"), vendas), vendas.Select(VendaDto.De).ToList()));
        });

        g.MapPost("/", async (RegistrarVenda dados, PrecificacaoDb db) =>
        {
            var erros = new Dictionary<string, string[]>();
            if (dados.Quantidade <= 0) erros["quantidade"] = ["A quantidade deve ser maior que zero."];
            if (dados.ValorRecebido < 0) erros["valorRecebido"] = ["O valor não pode ser negativo."];
            var receita = await db.ObterReceitaAsync(dados.ReceitaId);
            if (receita is null) erros["receitaId"] = ["Receita não encontrada."];
            if (erros.Count > 0) return Results.ValidationProblem(erros);

            var venda = RegistroVenda.Criar(receita!, await db.ObterConfiguracaoAsync(), dados.Quantidade, dados.ValorRecebido,
                dados.Data ?? DateOnly.FromDateTime(DateTime.Now));
            db.Vendas.Add(venda);
            await db.SaveChangesAsync();
            return Results.Created($"/api/vendas/{venda.Id}", VendaDto.De(venda));
        });

        g.MapDelete("/{id:int}", async (int id, PrecificacaoDb db) =>
        {
            if (await db.Vendas.FindAsync(id) is not { } venda) return Results.NotFound();
            db.Vendas.Remove(venda);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }

    private static bool TentarLerMes(string? texto, out DateOnly inicio)
    {
        var hoje = DateOnly.FromDateTime(DateTime.Now);
        inicio = new DateOnly(hoje.Year, hoje.Month, 1);
        if (string.IsNullOrWhiteSpace(texto)) return true;
        return DateOnly.TryParseExact(texto + "-01", "yyyy-MM-dd", out inicio);
    }

    private static Task<List<Venda>> VendasDoMes(PrecificacaoDb db, DateOnly inicio) =>
        db.Vendas.AsNoTracking()
            .Where(v => v.Data >= inicio && v.Data < inicio.AddMonths(1))
            .OrderByDescending(v => v.Data).ThenByDescending(v => v.Id)
            .ToListAsync();

    // ---------- Configuração e painel ----------

    private static void MapConfiguracao(RouteGroupBuilder g)
    {
        g.MapGet("/", async (PrecificacaoDb db) => ConfiguracaoDto.De(await db.ObterConfiguracaoAsync()));

        g.MapPut("/", async (ConfiguracaoDto dados, PrecificacaoDb db) =>
        {
            var erros = new Dictionary<string, string[]>();
            if (dados.ValorHoraTrabalho < 0) erros["valorHoraTrabalho"] = ["O valor da hora não pode ser negativo."];
            if (dados.CustosFixosMensais < 0) erros["custosFixosMensais"] = ["Os custos fixos não podem ser negativos."];
            if (dados.HorasTrabalhadasMes < 0) erros["horasTrabalhadasMes"] = ["As horas não podem ser negativas."];
            if (dados.MetaMargem is < 0 or > CalculadoraPreco.MargemMaxima) erros["metaMargem"] = ["A meta deve ficar entre 0 e 0,95."];
            if (!Enum.IsDefined(dados.Modo)) erros["modo"] = ["Use Completa ou Parcial."];
            if (erros.Count > 0) return Results.ValidationProblem(erros);

            var config = await db.ObterConfiguracaoAsync();
            config.Modo = dados.Modo;
            config.ValorHoraTrabalho = dados.ValorHoraTrabalho;
            config.CustosFixosMensais = dados.CustosFixosMensais;
            config.HorasTrabalhadasMes = dados.HorasTrabalhadasMes;
            config.MetaMargem = dados.MetaMargem;
            await db.SaveChangesAsync();
            return Results.Ok(ConfiguracaoDto.De(config));
        });
    }

    private static async Task<PainelDto> ObterPainel(PrecificacaoDb db)
    {
        var config = await db.ObterConfiguracaoAsync();
        var receitas = await db.Receitas.AsNoTracking().Include(r => r.Itens).ThenInclude(i => i.Insumo).ToListAsync();
        var insumos = await db.Insumos.AsNoTracking().ToListAsync();

        var margemMedia = receitas.Count > 0 ? Math.Round(receitas.Average(r => r.MargemEfetiva(config)), 4) : 0;
        var recentes = receitas.OrderByDescending(r => r.AtualizadoEm).Take(3).Select(r => ReceitaResumoDto.De(r, config)).ToList();

        TentarLerMes(null, out var mes);
        var vendas = await VendasDoMes(db, mes);

        return new PainelDto(margemMedia, config.MetaMargem, receitas.Count, insumos.Count(i => i.VariacaoPreco > 0), recentes,
            ResumoVendasDto.De(mes.ToString("yyyy-MM"), vendas));
    }
}
