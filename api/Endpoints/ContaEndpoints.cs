using System.Net.Mail;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Precificacao.Api.Contracts;
using Precificacao.Api.Data;
using Precificacao.Api.Domain;
using Precificacao.Api.Services;

namespace Precificacao.Api.Endpoints;

/// <summary>Cadastro, login e dados da confeiteira conectada.</summary>
public static class ContaEndpoints
{
    public const string PoliticaTentativas = "tentativas-conta";
    private const int SenhaMinima = 8;

    private static readonly PasswordHasher<Usuario> Hasher = new();

    /// <summary>Hash de uma senha qualquer, para o login levar o mesmo tempo com ou sem conta (não entrega quais e-mails existem).</summary>
    private static readonly string HashFalso = Hasher.HashPassword(new Usuario(), Guid.NewGuid().ToString());

    public static void MapConta(this RouteGroupBuilder g)
    {
        g.MapPost("/cadastrar", CadastrarAsync).AllowAnonymous().RequireRateLimiting(PoliticaTentativas);
        g.MapPost("/entrar", EntrarAsync).AllowAnonymous().RequireRateLimiting(PoliticaTentativas);
        g.MapGet("/eu", async (PrecificacaoDb db) =>
            await db.Usuarios.FindAsync(db.UsuarioIdAtual) is { } u ? Results.Ok(UsuarioDto.De(u)) : Results.Unauthorized());
    }

    private static string Normalizar(string? email) => (email ?? "").Trim().ToLowerInvariant();

    private static bool EmailValido(string email) =>
        email.Length <= 200 && MailAddress.TryCreate(email, out var m) && m.Address == email && email.Contains('.');

    private static async Task<IResult> CadastrarAsync(Cadastro dados, PrecificacaoDb db, Tokens tokens)
    {
        var nome = (dados.Nome ?? "").Trim();
        var email = Normalizar(dados.Email);
        var senha = dados.Senha ?? "";

        var erros = new Dictionary<string, string[]>();
        if (nome.Length == 0) erros["nome"] = ["Informe seu nome."];
        else if (nome.Length > 80) erros["nome"] = ["Use até 80 letras."];
        if (!EmailValido(email)) erros["email"] = ["Informe um e-mail válido."];
        if (senha.Length < SenhaMinima) erros["senha"] = [$"A senha precisa ter pelo menos {SenhaMinima} caracteres."];
        else if (senha.Length > 128) erros["senha"] = ["Use no máximo 128 caracteres."];
        if (erros.Count == 0 && await db.Usuarios.AnyAsync(u => u.Email == email))
            erros["email"] = ["Já existe uma conta com este e-mail."];
        if (erros.Count > 0) return Results.ValidationProblem(erros);

        var primeiraConta = !await db.Usuarios.AnyAsync();
        var usuario = new Usuario { Nome = nome, Email = email };
        usuario.SenhaHash = Hasher.HashPassword(usuario, senha);
        db.Usuarios.Add(usuario);
        await db.SaveChangesAsync();

        // Os dados de antes das contas existirem ficam com a primeira confeiteira que se cadastrar.
        if (primeiraConta)
        {
            await db.Insumos.IgnoreQueryFilters().Where(x => x.UsuarioId == null).ExecuteUpdateAsync(s => s.SetProperty(x => x.UsuarioId, usuario.Id));
            await db.Receitas.IgnoreQueryFilters().Where(x => x.UsuarioId == null).ExecuteUpdateAsync(s => s.SetProperty(x => x.UsuarioId, usuario.Id));
            await db.Vendas.IgnoreQueryFilters().Where(x => x.UsuarioId == null).ExecuteUpdateAsync(s => s.SetProperty(x => x.UsuarioId, usuario.Id));
            await db.Configuracoes.IgnoreQueryFilters().Where(x => x.UsuarioId == null).ExecuteUpdateAsync(s => s.SetProperty(x => x.UsuarioId, usuario.Id));
        }

        return Results.Created("/api/conta/eu", Sessao(usuario, tokens));
    }

    private static async Task<IResult> EntrarAsync(Entrada dados, PrecificacaoDb db, Tokens tokens)
    {
        var email = Normalizar(dados.Email);
        var usuario = await db.Usuarios.FirstOrDefaultAsync(u => u.Email == email);
        var resultado = Hasher.VerifyHashedPassword(usuario ?? new Usuario(), usuario?.SenhaHash ?? HashFalso, dados.Senha ?? "");

        if (usuario is null || resultado == PasswordVerificationResult.Failed)
            return Results.Problem("E-mail ou senha incorretos.", statusCode: StatusCodes.Status401Unauthorized);

        if (resultado == PasswordVerificationResult.SuccessRehashNeeded)
        {
            usuario.SenhaHash = Hasher.HashPassword(usuario, dados.Senha!);
            await db.SaveChangesAsync();
        }
        return Results.Ok(Sessao(usuario, tokens));
    }

    private static SessaoDto Sessao(Usuario usuario, Tokens tokens)
    {
        var (token, expira) = tokens.Emitir(usuario);
        return new SessaoDto(token, expira, UsuarioDto.De(usuario));
    }
}
