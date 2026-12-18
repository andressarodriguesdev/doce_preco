using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Precificacao.Api.Data;
using Precificacao.Api.Endpoints;
using Precificacao.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<UsuarioAtual>();
builder.Services.AddDbContext<PrecificacaoDb>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Default")
        ?? throw new InvalidOperationException("Configure a conexão 'ConnectionStrings:Default' com o PostgreSQL.")));

// ---------- Login ----------
// A chave assina os tokens: quem a tiver consegue se passar por qualquer confeiteira. Nunca vai para o código.
builder.Services.AddSingleton(sp =>
{
    var chave = sp.GetRequiredService<IConfiguration>()["Jwt:Chave"];
    if (string.IsNullOrWhiteSpace(chave) || Encoding.UTF8.GetByteCount(chave) < 32)
        throw new InvalidOperationException(
            "Configure 'Jwt:Chave' com pelo menos 32 caracteres (user-secrets em desenvolvimento, variável Jwt__Chave na nuvem).");
    return new Tokens(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(chave)));
});
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme).Configure<Tokens>((o, tokens) =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = tokens.Validacao();
});
builder.Services.AddAuthorization();

// ---------- Limite de requisições ----------
// Cadastro e login: poucas tentativas por minuto, contra quem tenta adivinhar senhas.
// Resto da API: um teto generoso por confeiteira, contra abuso.
static int Limite(HttpContext ctx, string chave, int padrao) =>
    ctx.RequestServices.GetRequiredService<IConfiguration>().GetValue($"Limites:{chave}", padrao);
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy(ContaEndpoints.PoliticaTentativas, ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "sem-ip",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = Limite(ctx, "TentativasContaPorMinuto", 10), Window = TimeSpan.FromMinutes(1) }));
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.User.FindFirst("sub")?.Value ?? ctx.Connection.RemoteIpAddress?.ToString() ?? "sem-ip",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = Limite(ctx, "RequisicoesPorMinuto", 300), Window = TimeSpan.FromMinutes(1) }));
});

// O app (web, emulador ou celular na mesma rede) chama a API de outra origem durante o desenvolvimento.
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

// Falha logo ao subir, e não no primeiro login, se a chave dos tokens não estiver configurada.
app.Services.GetRequiredService<Tokens>();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<PrecificacaoDb>();
    // Cria o banco e as tabelas na primeira execução. Ao versionar o esquema, trocar por migrations.
    await db.Database.EnsureCreatedAsync();
    await db.AtualizarEsquemaAsync();
    if (app.Configuration.GetValue<bool>("Seed:DadosExemplo"))
        await DadosExemplo.PopularAsync(db);
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseCors();
}
else
{
    app.UseHttpsRedirection();
}

app.UseExceptionHandler();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapPrecificacao();

app.Run();

public partial class Program;
