from functools import lru_cache
from google import genai
from config import GEMINI_API_KEY


@lru_cache
def get_client() -> genai.Client:
    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not set. Add it to backend/.env")
    return genai.Client(api_key=GEMINI_API_KEY)
