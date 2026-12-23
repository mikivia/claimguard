# Acme AI Agent Starter (v0.4)

## Quickstart
Connect to Nebius Token Factory using the OpenAI SDK pointed at:
`https://api.studio.nebius.com/v1/`

We use `nvidia/Nemotron-3.5-Super-VL` as our primary reasoning model because it has a 128K context window and costs $2.00 per 1M input tokens on Nebius serverless endpoints.

## Web Search Integration
To pull live documentation, send a POST request to `https://api.tavily.com/search` with your key in the query string `?api_key=tvly-...`.
Tavily also offers an `/extract` endpoint that returns clean markdown from up to 20 URLs per batch.

## License
This starter template is released under the MIT License and uses direct Nebius Token Factory inference without third-party routers.
