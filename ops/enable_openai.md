# Enable OpenAI (GPT-4o) for all clients

This file documents how to enable OpenAI for AI features (cold-call script,
review summary, WhatsApp opener) in this project.

1) Set the OpenAI API key in your environment / deployment secrets:

```
OPENAI_API_KEY=sk-...your-key...
```

2) (Optional) Choose the model. Defaults to `gpt-4o`. Use `gpt-4o-mini` for a
cheaper, higher-volume setup:

```
OPENAI_MODEL=gpt-4o
```

3) Confirm the config file `config/llm_providers.json` has `gpt_4o.enabled: true`.

4) Deploy backend or restart the service so environment variables are picked up.

Notes:
- The backend uses the official `openai` Python SDK (see `backend/requirements.txt`).
- For local testing, export `OPENAI_API_KEY` in your shell.

Security:
- Never commit real API keys. Store them in your deployment provider's secret manager.
