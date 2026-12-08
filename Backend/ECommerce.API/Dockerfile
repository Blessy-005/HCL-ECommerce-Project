FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["Backend/ECommerce.API/ECommerce.API.csproj", "Backend/ECommerce.API/"]
RUN dotnet restore "Backend/ECommerce.API/ECommerce.API.csproj"

COPY Backend/ECommerce.API/ Backend/ECommerce.API/
WORKDIR /src/Backend/ECommerce.API
RUN dotnet publish "ECommerce.API.csproj" -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080

COPY --from=build /app/publish .
USER app

ENTRYPOINT ["dotnet", "ECommerce.API.dll"]
