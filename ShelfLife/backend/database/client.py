from functools import lru_cache
from supabase import Client, create_client
from config import SUPABASE_KEY, SUPABASE_URL


@lru_cache
def get_supabase() -> Client:
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise RuntimeError("SUPABASE_URL / SUPABASE_KEY are not set. Add them to backend/.env")
    return create_client(SUPABASE_URL, SUPABASE_KEY)
