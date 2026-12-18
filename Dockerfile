# API do Doce Preço. O app (mobile/) não entra aqui: vira APK pelo EAS.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY api/Precificacao.Api.csproj api/
RUN dotnet restore api/Precificacao.Api.csproj
COPY api/ api/
RUN dotnet publish api/Precificacao.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
# Roda sem privilégios de administrador (usuário que já vem na imagem da Microsoft).
USER $APP_UID
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080
ENTRYPOINT ["dotnet", "Precificacao.Api.dll"]
