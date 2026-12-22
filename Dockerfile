# Etapa 1: Build
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app

# Copia los archivos de solución y .csproj de los proyectos principales
COPY *.sln global.json Directory.Build.props ./
COPY MoneyTracker.Tests/*.csproj MoneyTracker.Tests/
COPY MoneyTracker.Application/*.csproj MoneyTracker.Application/
COPY MoneyTracker.Domain/*.csproj MoneyTracker.Domain/
COPY MoneyTracker.Infrastructure/*.csproj MoneyTracker.Infrastructure/
COPY MoneyTracker.UI/*.csproj MoneyTracker.UI/
COPY MoneyTracker.Api/*.csproj MoneyTracker.Api/
COPY MoneyTracker.ApiClient/*.csproj MoneyTracker.ApiClient/

# Restaurar dependencias
RUN dotnet restore

# Copiar el resto del contenido
COPY . .

# Publicar el proyecto principal
RUN dotnet publish MoneyTracker.UI/MoneyTracker.UI.csproj -c Release -o /app/publish

# Etapa 2: Runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
# Not root: only the log and key folders are writable.
RUN mkdir -p /app/Logs /app/keys && chown -R $APP_UID /app/Logs /app/keys
USER $APP_UID

EXPOSE 8091

ENTRYPOINT ["dotnet", "MoneyTracker.UI.dll"]