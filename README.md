# SyncPad
SyncPad is a simple web app that lets users create, share, and edit text documents together in real time using password-protected links.

For AI summaries, set `GEMINI_API_KEY` in `server/.env` and optionally set `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`). Create an API key in Google AI Studio and restart the server. The summary is generated from the requesting editor's current text and is not saved in the room. Google receives the text; its free-tier terms do not permit submitting sensitive, confidential, or personal information.
