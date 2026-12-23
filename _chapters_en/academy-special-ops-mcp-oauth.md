---
layout: "chapter"
lang: en
date: 2026-07-27
title: "🔐 Connect to a secured MCP server with OAuth 2.0"
short_title: "OAuth 2.0 MCP Server"
description: "Practice connecting an MCP server protected with OAuth 2.0 authentication to a Microsoft Copilot Studio agent."
order: 999
category: "academy-labs"
parent: "aspecialops"
source_sha: "aa81deadb092e66b31f65f74506cba5c2218d12e"
source_url: "https://microsoft.github.io/agent-academy/special-ops/mcp-oauth/"
source_author: "Copilot Studio Agent Academy"
source_blog: "Copilot Studio Agent Academy"
source_published: "2026-10-29"
canonical_url: "https://microsoft.github.io/agent-academy/special-ops/mcp-oauth/"
---

<div class="info-box note" markdown="1">
**Translated article** — This article is based on [🔐 Secure an MCP Server with OAuth 2.0](https://microsoft.github.io/agent-academy/special-ops/mcp-oauth/) from the [Copilot Studio Agent Academy](https://microsoft.github.io/agent-academy/). The original wording takes precedence.
</div>

# 🔐 Secure an MCP Server with OAuth 2.0

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/mc-oauth-badge.png' | relative_url }}" alt="MCP OAuth Badge" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Operation Clearance Badge</figcaption></figure>

Welcome, agent. Your mission is **Operation Clearance**: connect a **secured MCP server** to a Microsoft Copilot Studio agent, with **OAuth 2.0** standing guard at the door. No token, no entry. You'll register the credentials, wire up the authorization code flow, and prove that only authenticated operatives can reach the HR candidate files. 🎯🔑

This mission builds on the concepts from the [Microsoft Copilot Studio ❤️ MCP](https://microsoft.github.io/agent-academy/special-ops/mcs-mcp/) mission. You worked with an unauthenticated MCP server there; here you'll secure a custom MCP server with OAuth 2.0 Authorization.

<div class="info-box note" markdown="1">
**Important: This mission uses the Microsoft Copilot harness**  
The Copilot Studio steps require an agent powered by the **Microsoft Copilot harness**. Turn on **New Experience** before you create the agent.

This harness was previously called the **GitHub Copilot harness**. The UI and screenshots may still show **GitHub Copilot** or **GitHub Copilot harness** while the rename rolls out; both refer to the Microsoft Copilot harness.
</div>

**Curriculum credit:** This mission adapts material from the [Microsoft Copilot Developer Camp](https://aka.ms/copilot-camp). Thanks to [Paolo Pialorsi](https://github.com/PaoloPia) and the Copilot Camp contributors for the original curriculum. This Agent Academy version updates the lab for the Microsoft Copilot harness and presents it in the Special Ops format.

## 🎯 Mission objectives

In this mission, you'll build:

- A pre-built **HR MCP server** (.NET) that validates OAuth 2.0 JWT bearer tokens
- Two **Microsoft Entra ID** app registrations — a backend (the API) and a client (Copilot Studio)
- A Copilot Studio agent that consumes the secured MCP tools using **OAuth 2.0 Authorization**

## ⚙️ Prerequisites

- Microsoft Copilot Studio trial or paid account with access to the **Microsoft Copilot harness**. If you don't have one, see the [course setup](https://microsoft.github.io/agent-academy/recruit/00-course-setup/) instructions.
- Permission to register applications in **Microsoft Entra ID** (and to grant admin consent).
- **Visual Studio Code**, the **.NET SDK**, and the **dev tunnel** CLI installed locally.

<div class="info-box note" markdown="1">
**Important: Microsoft Copilot harness billing**  
This mission uses the **Microsoft Copilot harness in Microsoft Copilot Studio**, which uses usage-based billing. Building, testing in Preview, evaluating, and using the agent might consume **Copilot Credits**. Review the [Copilot Credits billing overview](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/billing-credit-overview) before you begin.
</div>

### What is the OAuth 2.0 authorization code flow?

Think of OAuth 2.0 as the **clearance checkpoint** for your agent. Here's how the flow plays out in this mission:

1. **User authentication** — when a user triggers an MCP tool in your agent, they're asked to sign in to Microsoft Entra ID.
1. **Authorization code issued** — after login, Entra ID returns an authorization code to Copilot Studio via the redirect URI.
1. **Token exchange** — Copilot Studio exchanges that code (plus client credentials) for an access token.
1. **API access** — Copilot Studio sends the access token to your MCP server, which validates it before processing the request.

This ensures user credentials are never exposed to the server, tokens have limited lifetimes and scopes, and the server can verify identity and permissions.

## 🎯 The Scenario

Zava's HR team runs a candidate-management MCP server exposing sensitive people data. An unauthenticated endpoint is a non-starter for production. Your job: put OAuth 2.0 in front of it and connect it to a Copilot Studio agent so only authenticated employees can list, search, add, update, or remove candidates.

<div class="info-box note" markdown="1">
**Note**
Labs 1.1 and 1.2 run on your local machine and in the Entra admin center. Labs 1.3–1.5 run in Copilot Studio. Keep the server and dev tunnel running for the whole mission.
</div>

## 🧪 Lab 1.1: Set up the secured MCP server

The secured HR MCP server is an OAuth-protected version of a standard HR candidate server. It exposes the same tools:

- **list_candidates** — return the full list of candidates
- **search_candidates** — search by name, email, skills, or role
- **add_candidate** — add a new candidate
- **update_candidate** — update an existing candidate by email
- **remove_candidate** — remove a candidate by email

The difference: every request requires a valid OAuth 2.0 access token in the `Authorization` header, validated as a JWT against your Entra ID tenant.

1. Open the pre-built secured HR MCP server files in `./assets/hr-mcp-server-secured/`.

1. Open the folder in **Visual Studio Code**. The server is already implemented with OAuth 2.0 security.

    The main elements of the project are:

    - `Configuration/HRMCPServerConfiguration.cs` — configuration settings, including OAuth
    - `Data/candidates.json` — the candidate list
    - `Services/` — `ICandidateService.cs` / `CandidateService.cs` and `IAuthorizationService.cs` / `AuthorizationService.cs`
    - `Tools/HRTools.cs` and `Tools/Models.cs` — the MCP tools and their data models
    - `appsettings.json.sample` — the configuration template
    - `Program.cs` — entry point, where the MCP server initializes JWT authentication

<div class="info-box note" markdown="1">
**Note**
The server includes JWT bearer authentication middleware that validates incoming tokens against your Entra ID tenant, so only authenticated users can reach the HR tools.
</div>

<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/mcp-server-secured-01.png' | relative_url }}" alt="Code" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Code</figcaption></figure>

## 🧪 Lab 1.2: Configure Microsoft Entra ID applications

You'll register two applications: one for the HR MCP Server (backend/API) and one for the Copilot Studio client (frontend).

### Register the HR MCP Server application (backend)

1. Open [https://entra.microsoft.com](https://entra.microsoft.com) with your work account.

1. In the left navigation, select **App registrations** → **+ New registration**.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/entra-app-registration-01.png' | relative_url }}" alt="Register" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Register</figcaption></figure>

1. Configure the application with these settings:

    - **Name**:

    ```text
    HR MCP Server
    ```

    - **Supported account types**: **Accounts in this organizational directory only**
    - **Redirect URI**: leave blank for now (we'll configure this later if needed)

1. Select **Register** to create the application.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/entra-app-registration-02.png' | relative_url }}" alt="Register Button" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Register Button</figcaption></figure>

### Expose an API on the backend

1. In the **HR MCP Server** application, select **Expose an API**.

1. Next to **Application ID URI**, select **Add**, accept the default (`api://<client-id>`), and select **Save**.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/entra-expose-api-01.png' | relative_url }}" alt="Save" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Save</figcaption></figure>

1. In **Scopes defined by this API**, select **+ Add a scope** and configure:

    - **Scope name**: `HR.Manage`
    - **Who can consent?**: **Admins and users**
    - **Admin consent display name**: `Manage HR data`
    - **Admin consent description**:

        ```text
        Allows managing HR data as an Admin
        ```

    - **User consent display name**: `Manage HR data`
    - **User consent description**:

        ```text
        Allows managing HR data as a user
        ```

    - **State**: **Enabled**

1. Select **Add scope**.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/entra-add-scope-01.png' | relative_url }}" alt="Add Scope" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Add Scope</figcaption></figure>

1. On the **Overview** page, record the **Application (client) ID** and **Directory (tenant) ID** — you'll need them later.

### Register the Copilot Studio client application (frontend)

Now you need to create a second application that represents Copilot Studio as a client consuming the HR MCP Server.

1. Back in **App registrations**, select **+ New registration**.

1. Configure with the following properties and **Register**:

    - **Name**: `HR MCP Consumer`
    - **Supported account types**: **Accounts in this organizational directory only**
    - **Redirect URI**: leave blank (Copilot Studio provides it later)

### Create a client secret

After registration, configure the client application with the necessary permissions and credentials.

1. In the **HR MCP Consumer** application, select **Certificates & secrets** → **+ New client secret**.

1. Set a **Description** and an **Expires** period (e.g., 12 months), then select **Add**.

<div class="info-box note" markdown="1">
**Important**
Copy the secret **Value** immediately and store it securely — it will not be shown again.
</div>

### Configure API permissions

1. Select **API permissions** → **+ Add a permission** → **APIs my organization uses**, search **HR MCP Server**, and select it.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/entra-api-permissions-01.png' | relative_url }}" alt="Select MCP Server" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Select MCP Server</figcaption></figure>

1. Select **Delegated permissions**, check **HR.Manage**, then select **Add permissions**.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/entra-api-permissions-02.png' | relative_url }}" alt="Add Permissions" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Add Permissions</figcaption></figure>

1. Add Microsoft Graph delegated permissions: **+ Add a permission** → **Microsoft Graph** → **Delegated permissions** → select **email**, **openid**, **profile**, **User.Read** → **Add permissions**.

1. Select **Grant admin consent for [Your Tenant]** and confirm with **Yes**.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/entra-admin-consent-01.png' | relative_url }}" alt="Grant Consent" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Grant Consent</figcaption></figure>

1. From the **Overview** page, record the **Application (client) ID** (you already have the secret value).

### Configure and run the MCP server

1. Copy `appsettings.json.sample` to a new file named `appsettings.json` and update the `AzureAd` section:

    ```json
    {
      "AzureAd": {
        "Instance": "https://login.microsoftonline.com/",
        "TenantId": "[YOUR_TENANT_ID]",
        "ClientId": "[YOUR_HR_MCP_SERVER_CLIENT_ID]",
        "Audience": "[YOUR_HR_MCP_SERVER_CLIENT_ID]",
        "Scopes": "[YOUR_APPLICATION_ID_URI]/HR.Manage"
      }
    }
    ```

    Replace `[YOUR_TENANT_ID]` and `[YOUR_HR_MCP_SERVER_CLIENT_ID]` with the values from the backend app, and `[YOUR_APPLICATION_ID_URI]` with the Application ID URI (e.g., `api://xxxxxxxx-...`).

1. Save the file and start the server:

    ```bash
    dotnet run
    ```

    Any request without a valid access token is now rejected with **401 Unauthorized**.

### Expose the server with a dev tunnel

1. If you haven't installed dev tunnel, follow the [dev tunnels get-started guide](https://learn.microsoft.com/azure/developer/dev-tunnels/get-started), then host a tunnel:

    <div class="info-box note" markdown="1">
    **Important:** Replace `hr-mcp-secured` with a unique name (for example, `hr-mcp-secured-alex`).
    </div>

    ```bash
    devtunnel create hr-mcp-secured -a --host-header unchanged
    devtunnel port create hr-mcp-secured -p 47002
    devtunnel host hr-mcp-secured
    ```

1. Copy the **Connect via browser** URL and save it — you'll use it in Copilot Studio and in Entra ID.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/devtunnel-hosting-01.png' | relative_url }}" alt="Connect" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Connect</figcaption></figure>

<div class="info-box note" markdown="1">
**Tip:**
Keep both the server (`dotnet run`) and the tunnel (`devtunnel host hr-mcp-secured`) running throughout the mission.
</div>

### Confirm the Application ID URI

Leave the **Application ID URI** as the default `api://<client-id>` you set earlier. Do not replace it with the dev tunnel URL. Microsoft Entra ID accepts an `https://` identifier URI only when its host is a verified domain of your tenant, and `devtunnels.ms` cannot be verified, so the edit fails with `Values of IdentifierUris property must use a verified domain of the organization or its subdomain`. See [Restrictions on identifier URIs of Microsoft Entra applications](https://learn.microsoft.com/entra/identity-platform/identifier-uri-restrictions) for the supported formats.

The dev tunnel URL is still the address Copilot Studio calls. The server builds its RFC 9728 `resource` value and `resource_metadata` URL from the incoming request host, so the tunnel is picked up automatically, and the access token audience stays the server's client ID.

1. Confirm `appsettings.json` matches the following, then stop the server (`Ctrl+C`) and start it again with `dotnet run`:

    ```json
    {
      "AzureAd": {
        "Instance": "https://login.microsoftonline.com/",
        "TenantId": "[YOUR_TENANT_ID]",
        "ClientId": "[YOUR_HR_MCP_SERVER_CLIENT_ID]",
        "Audience": "[YOUR_HR_MCP_SERVER_CLIENT_ID]",
        "Scopes": "api://[YOUR_HR_MCP_SERVER_CLIENT_ID]/HR.Manage"
      }
    }
    ```

<!-- REFORMAT-ONLY: Lab 1.2 runs in the Entra admin center and local terminal; it does not
     depend on the Copilot Studio experience. Screenshots were not recaptured. -->

## 🧪 Lab 1.3: Create the agent in Copilot Studio

Now create the agent that will consume the secured MCP server.

1. Navigate to [Microsoft Copilot Studio](https://copilotstudio.microsoft.com) and sign in. On the home page, select the **Agent** card. You land directly in the Build editor.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/1.1_01_CreateAgent.png' | relative_url }}" alt="Build your agent" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Build your agent</figcaption></figure>

1. Copy and paste the following as the **Name your agent** value:

    ```text
    HR Candidate Management (Secured)
    ```

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/step-agent-name-annotated.png' | relative_url }}" alt="Name your agent" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Name your agent</figcaption></figure>

1. Select the **Instructions** field on the Build tab and copy and paste the following as the **Instructions**:

    ```text
    You are a helpful HR assistant that specializes in secure candidate management. You can help users search for candidates, check their availability, get detailed candidate information, and add new candidates to the system.

    All operations require user authentication through OAuth 2.0 to ensure data security and compliance with enterprise policies.

    Always provide clear and helpful information about candidates, including their skills, experience, contact details, and availability status.
    ```

1. In the right-hand configuration panel, open the **Model** dropdown and select **GPT-5 Chat**.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/step-model-dropdown.png' | relative_url }}" alt="Select GPT-5 Chat" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Select GPT-5 Chat</figcaption></figure>

1. Select **Save** in the top toolbar.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/step-agent-configured.png' | relative_url }}" alt="Agent configured" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Agent configured</figcaption></figure>

1. In the **Knowledge** section on the Build tab, remove the **Search all websites** source by selecting its **X** (Remove). This restricts the agent to the tools and knowledge you explicitly configure.

1. Configure conversation starters. Select **More options (…)** in the top toolbar → **Settings** → the **Greeting & prompts** tab → under **Suggested prompts**, select **Add a suggested prompt** and fill in each **Title** and **Message**:

    - Title: `List all candidates` — Message: `Show me all candidates in the HR system`
    - Title: `Search candidates` — Message: `Search for candidates with skills in [SKILL]`
    - Title: `Add new candidate` — Message: `Add a new candidate with firstname [FIRSTNAME], lastname [LASTNAME], email [EMAIL], role [ROLE], languages [LANGUAGES], and skills [SKILLS]`

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/step-suggested-prompts-filled.png' | relative_url }}" alt="Suggested prompts" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Suggested prompts</figcaption></figure>

1. Close **Settings** and select **Save**.

## 🧪 Lab 1.4: Register the MCP tool with OAuth 2.0

Now add the secured MCP server as a tool and wire up OAuth 2.0.

1. In the right-hand configuration panel, on the **Tools** section, select **Add tool**. In the **Add a tool** dialog, select the custom **Add** (+) control and choose **Model Context Protocol (MCP)** to create a new custom MCP server.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/step-mcp-tab-annotated.png' | relative_url }}" alt="Add a custom MCP tool" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Add a custom MCP tool</figcaption></figure>

1. In the **Add MCP server** dialog, enter the basic settings:

    - **Server name**:

        ```text
        HR MCP Server Secured
        ```

    - **Server description**:

        ```text
        Securely manages HR candidates with OAuth 2.0 authentication for enterprise compliance
        ```

    - **Server URL**: the dev tunnel **Connect via browser** URL you saved earlier

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/step-mcp-server-details.png' | relative_url }}" alt="Server details" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Server details</figcaption></figure>

1. Under **Authentication**, select **OAuth 2.0**, then set **Configuration type** to **Manual** and configure:

    - **Client ID**: the **Application (client) ID** of your **HR MCP Consumer** app
    - **Client secret**: the client secret **Value** you saved earlier
    - **Authorization URL**:

        ```text
        https://login.microsoftonline.com/[YOUR_TENANT_ID]/oauth2/v2.0/authorize
        ```

    - **Token URL**:

        ```text
        https://login.microsoftonline.com/[YOUR_TENANT_ID]/oauth2/v2.0/token
        ```

    - **Refresh token URL**:

        ```text
        https://login.microsoftonline.com/[YOUR_TENANT_ID]/oauth2/v2.0/token
        ```

    - **Scopes**: enter these scopes, separated by spaces:

        <div class="info-box note" markdown="1">
        **Important:** These scopes are temporary — you'll replace them with the secured server's real scope (`api://[YOUR_HR_MCP_SERVER_CLIENT_ID]/HR.Manage`) once the connection is established.
        </div>

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/step-oauth-config.png' | relative_url }}" alt="OAuth 2.0 Manual configuration" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>OAuth 2.0 Manual configuration</figcaption></figure>

1. Select **Add** to create the MCP server configuration.

1. After the tool is created, Copilot Studio generates a **Redirect URL**. Copy it, then in the [Entra admin center](https://entra.microsoft.com) open the **HR MCP Consumer** app → **Authentication** → **+ Add a platform**/**+ Add Redirect URI** → **Web**, paste the Redirect URL, and select **Configure**.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/entra-redirect-uri-01.png' | relative_url }}" alt="Configure" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Configure</figcaption></figure>

1. *(Optional)* Configure the Power Apps custom connector if your environment requires it. In [Power Automate](https://make.powerautomate.com), select the correct environment → **More** → **Discover all** → **Custom connectors**, edit the **HR MCP Server Secured** connector's **Security** tab, set the **Client Secret**, **Resource URL** (the Application ID URI, `api://[YOUR_HR_MCP_SERVER_CLIENT_ID]`), and **Scope** (`HR.Manage`), then **Update connector**.

1. Complete the connection: in the tool configuration, select **Not connected** → **Create new connection** → **Create**, authenticate with a valid work account, and grant consent if prompted. Then select **Add**.

1. Open the **HR MCP Server Secured** tool chip to confirm the five available tools: `list_candidates`, `search_candidates`, `add_candidate`, `update_candidate`, `remove_candidate`.

## 🧪 Lab 1.5: Test the agent

Time to verify that OAuth 2.0 is guarding the door.

1. Select **Publish** in the top toolbar and wait for publishing to complete.

1. Select the **Preview** tab. Send a prompt, for example by selecting the **List all candidates** suggested prompt.

    <figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/step-preview.png' | relative_url }}" alt="Preview with suggested prompts" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Preview with suggested prompts</figcaption></figure>

1. On the first secured tool call, an inline **Permission Required** card appears asking to use your credentials to access the external server. Select **Allow**.

    <div class="info-box note" markdown="1">
    **Note:** If your connection is missing or the token has expired, you may instead see **Open connection manager**. If so, select it, choose **Connect**, sign in with your work account, grant consent, and confirm the connection shows **Connected**, then return and re-send your prompt.
    </div>

1. Confirm the agent calls the secured MCP server and returns the candidate list. Try more prompts to exercise the other tools:

    ```text
    Search for candidates with Training skills
    ```

    ```text
    Get candidate with email bob.brown@example.com
    ```

    <div class="info-box note" markdown="1">
    **Tip:** After the first authentication, your access token is cached — you won't re-authenticate on every request unless it expires or is revoked.
    </div>

<div class="info-box note" markdown="1">
**Note**
**Monitoring the server:** while the agent runs, the .NET terminal logs each tool call along with the incoming `Authorization: Bearer` header, so you can verify the JWT access token is being sent and validated.
</div>

## ✅ Mission Accomplished

Congrats, agent — **Operation Clearance** is complete! Your Copilot Studio agent now reaches the HR candidate files only after passing the OAuth 2.0 checkpoint.

In this mission, you accomplished:

✅ **Secured MCP**: Configured an MCP server with OAuth 2.0 JWT token validation
✅ **Entra ID Registrations**: Registered backend and client apps for secure API access
✅ **Authorization Code Flow**: Configured OAuth 2.0 in Copilot Studio end to end
✅ **Authenticated Tool Use**: Consumed secured MCP tools with enterprise-grade authentication

## 🏅 Claim your completion badge
<figure class="screenshot"><img src="{{ '/assets/academy/special-ops-mcp-oauth/mc-oauth-badge.png' | relative_url }}" alt="MCP OAuth Badge" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>Operation Clearance Badge</figcaption></figure>

Congrats, agent — mission accomplished! Now it's time to claim your badge.

Simply submit the badge request form and answer all required questions:

[https://aka.ms/agent-academy-special-ops/mcp-oauth/form](https://aka.ms/agent-academy-special-ops/mcp-oauth/form)

Once your submission is reviewed, you will receive an email from Global AI Community with instructions to claim your badge.

<div class="info-box note" markdown="1">
**Tip:**
If you do not see the email, check your spam or junk folder.
</div>

## 📚 Tactical Resources

🔗 [Microsoft Learn MCP Server](https://microsoft.github.io/agent-academy/special-ops/ms-learn-mcp/) — Connect the hosted Microsoft Learn Docs MCP Server to an agent

🔗 [Microsoft Copilot Studio ❤️ MCP](https://microsoft.github.io/agent-academy/special-ops/mcs-mcp/) — Build and deploy your own custom MCP server

📖 [Copilot Studio MCP connections](https://learn.microsoft.com/microsoft-copilot-studio/connections-mcp)

📖 [Microsoft Entra ID app registrations](https://learn.microsoft.com/entra/identity-platform/quickstart-register-app)

📖 [OAuth 2.0 authorization code flow](https://learn.microsoft.com/entra/identity-platform/v2-oauth2-auth-code-flow)

📖 [Model Context Protocol overview](https://modelcontextprotocol.io/introduction)
