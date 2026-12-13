# Isolated staging fixtures

`seed.cjs` owns the synthetic Core user, specialist, doctor, and plan fixtures.
The AI staging runners `ai-agent/staging/e2e.py` and `chat_e2e.py` read this file
from the sibling Core checkout and pipe it to `node -` inside the Core container.
Its `/app/dist` schema imports intentionally refer to the compiled container app.

Requires `STAGING_ISOLATED=true`, the exact isolated `MONGO_URI`, and a fixture
password supplied by the existing staging environment. The guard rejects any
other database before connecting. Do not run directly against a host database.
