using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Precificacao.Api.Data;
using Precificacao.Api.Endpoints;
using Precificacao.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Na nuvem (Railway e parecidos) a porta vem na variável PORT.
if (Environment.GetEnvironmentVariable("PORT") is { Length: > 0 } porta)
    builder.WebHost.UseUrls($"http://0.0.0.0:{porta}");

// Na nuvem a API fica atrás de um proxy que cuida do HTTPS. Os cabeçalhos X-Forwarded-* dizem o IP real
// da confeiteira (usado no limite de tentativas) e que a conexão original era HTTPS.
// O proxy não tem IP fixo, então todos são aceitos. Proxy:Saltos diz quantos proxies há na frente da API:
// com 1, vale só o último IP da lista, o que o próprio proxy anotou, e o que o cliente inventar antes é ignorado.
// Proxy:CabecalhoIp (opcional) usa um cabeçalho próprio do provedor, como CF-Connecting-IP, quando ele é mais confiável.
builder.Services.AddOptions<ForwardedHeadersOptions>().Configure<IConfiguration>((o, config) =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.ForwardLimit = config.GetValue("Proxy:Saltos", 1);
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
});
builder.Services.AddHttpsRedirection(o => o.HttpsPort = 443);

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<UsuarioAtual>();
builder.Services.AddDbContext<PrecificacaoDb>(o =>
    o.UseNpgsql(new Npgsql.NpgsqlConnectionStringBuilder(Conexao.Normalizar(builder.Configuration.GetConnectionString("Default")
        ?? throw new InvalidOperationException("Configure a conexão 'ConnectionStrings:Default' com o PostgreSQL.")))
    {
        // Sem Kerberos: evita que o driver procure a biblioteca do sistema (que a imagem Docker não tem) a cada conexão.
        GssEncryptionMode = Npgsql.GssEncryptionMode.Disable,
    }.ConnectionString));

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

app.UseForwardedHeaders();
if (app.Configuration["Proxy:CabecalhoIp"] is { Length: > 0 } cabecalhoIp)
{
    app.Use((ctx, proximo) =>
    {
        if (System.Net.IPAddress.TryParse(ctx.Request.Headers[cabecalhoIp].ToString().Split(',')[0].Trim(), out var ip))
            ctx.Connection.RemoteIpAddress = ip;
        return proximo(ctx);
    });
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseCors();
}
else
{
    // A checagem de saúde da nuvem chama a API direto, por HTTP, sem passar pelo proxy.
    app.UseWhen(ctx => !ctx.Request.Path.StartsWithSegments("/saude"), a => a.UseHttpsRedirection());
}

app.UseExceptionHandler();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
// Para a nuvem saber se a API está de pé. Não exige login nem expõe nada.
app.MapGet("/saude", () => Results.Ok(new { status = "ok" })).DisableRateLimiting();
// Diagnóstico temporário (Diagnostico:Ip = true): mostra a quem chama o IP que a API enxerga para ela mesma,
// para conferir na nuvem se o limite de tentativas está separando as pessoas. Desligado por padrão.
if (app.Configuration.GetValue<bool>("Diagnostico:Ip"))
    app.MapGet("/saude/ip", (HttpContext ctx) => Results.Ok(new
    {
        ipVisto = ctx.Connection.RemoteIpAddress?.ToString(),
        xForwardedFor = ctx.Request.Headers["X-Forwarded-For"].ToString(),
        cfConnectingIp = ctx.Request.Headers["CF-Connecting-IP"].ToString(),
        trueClientIp = ctx.Request.Headers["True-Client-IP"].ToString(),
    }));
app.MapPrecificacao();

app.Run();

public partial class Program;
