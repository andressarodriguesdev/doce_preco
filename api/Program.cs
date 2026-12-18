using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Precificacao.Api.Data;
using Precificacao.Api.Endpoints;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddDbContext<PrecificacaoDb>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Default")
        ?? throw new InvalidOperationException("Configure a conexão 'ConnectionStrings:Default' com o PostgreSQL.")));

// O app (web, emulador ou celular na mesma rede) chama a API de outra origem durante o desenvolvimento.
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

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
app.MapPrecificacao();

app.Run();

public partial class Program;
