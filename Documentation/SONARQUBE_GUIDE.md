# SonarQube Guide

## Prerequisites

- Docker Desktop running on Windows
- Existing SonarQube Community container running on port `9000` with persistent volumes:
  - `sonarqube_data`
  - `sonarqube_extensions`
  - `sonarqube_logs`
  *(Never remove or overwrite these volumes.)*
- Java JDK 17+ (required by SonarScanner for .NET)
- SonarScanner for .NET global tool:
  ```powershell
  dotnet tool install --global dotnet-sonarscanner
  ```

## Generating a SonarQube Token

1. Open `http://localhost:9000` in your browser and sign in.
2. Create a project (e.g., key `hcl-ecommerce-project`).
3. Go to **My Account -> Security -> Generate Tokens** and create a Project Analysis Token.
4. Keep the token in an environment variable (never commit it to Git):
   ```powershell
   $env:SONAR_TOKEN="<YOUR_SONARQUBE_TOKEN>"
   ```

## Analyzing the .NET Backend + Angular Frontend

Run from the repository root (`D:\HCL_Training\HCL-ECommerce-Project`):

1. **Begin scan** (pass OpenCover/Cobertura coverage and Angular sources):
   ```powershell
   dotnet sonarscanner begin `
     /k:"hcl-ecommerce-project" `
     /n:"HCL E-Commerce Project" `
     /d:sonar.host.url="http://localhost:9000" `
     /d:sonar.token="$env:SONAR_TOKEN" `
     /d:sonar.cs.opencover.reportsPaths="Backend/ECommerce.Tests/TestResults/*/coverage.opencover.xml" `
     /d:sonar.exclusions="**/node_modules/**,**/dist/**,**/bin/**,**/obj/**,**/TestResults/**"
   ```
2. **Build solution:**
   ```powershell
   dotnet build .\ECommerce.slnx --no-incremental
   ```
3. **Run tests with OpenCover coverage (for SonarQube .NET coverage import):**
   ```powershell
   dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --no-build --collect:"XPlat Code Coverage" --results-directory .\Backend\ECommerce.Tests\TestResults -- DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Format=opencover
   ```
4. **End scan and upload results:**
   ```powershell
   dotnet sonarscanner end /d:sonar.token="$env:SONAR_TOKEN"
   ```

## Analyzing Angular Standalone (Optional via `sonar-scanner`)

A reference [sonar-project.properties](../sonar-project.properties) file is included at the repository root for scanning `Frontend/ecommerce-ui/src` with the standard SonarScanner CLI if needed:

```powershell
sonar-scanner -Dsonar.host.url=http://localhost:9000 -Dsonar.token=$env:SONAR_TOKEN
```

## Reviewing Results

Open `http://localhost:9000/dashboard?id=hcl-ecommerce-project` to review Quality Gate status, bugs, vulnerabilities, security hotspots, code smells, and test coverage.
