import os

from dotenv import load_dotenv
from fastapi import FastAPI
from supabase import create_client

# Load settings from our .env file
load_dotenv()

# Read Supabase connection information
supabase_url = os.getenv("SUPABASE_URL")
supabase_key = os.getenv("SUPABASE_KEY")

# Create our ShelfLife API
app = FastAPI()

# Connect to Supabase
if not supabase_url or not supabase_key:
    raise RuntimeError("Missing Supabase settings in .env")

supabase = create_client(supabase_url, supabase_key)


@app.get("/")
def home():
    return {"message": "ShelfLife API is running!"}


@app.get("/inventory")
def get_inventory():
    response = supabase.table("inventory").select("*").execute()
    return {"inventory": response.data}
