# Enable Claude Haiku 4.5 for all clients

This file documents how to enable Claude Haiku 4.5 for all clients in this project.

1) Set the Anthropic API key in your environment / deployment secrets:

```
ANTHROPIC_API_KEY=sk-...your-key...
```

2) Confirm the config file `config/llm_providers.json` has `claude_haiku_4_5.enabled: true`.

3) Deploy backend or restart the service so environment variables are picked up.

Notes:
- This repository does not ship an Anthropic client by default. Use an internal service that reads `config/llm_providers.json` and loads the proper SDK (Anthropic) when enabled.
- For local testing, export `ANTHROPIC_API_KEY` in your shell.

Security:
- Never commit real API keys. Store them in your deployment provider's secret manager.
