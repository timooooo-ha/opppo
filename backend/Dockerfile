FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build

WORKDIR /src

COPY WebApiApp.csproj .
RUN dotnet restore WebApiApp.csproj

COPY . .
RUN dotnet publish WebApiApp.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

USER $APP_UID

ENTRYPOINT [ "dotnet", "WebApiApp.dll" ]