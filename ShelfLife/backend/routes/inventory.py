
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from supabase import create_client
from typing import Optional
from uuid import UUID
from datetime import date
import os

router = APIRouter(prefix="/inventory", tags=["Inventory"])

from pathlib import Path
from dotenv import load_dotenv

load_dotenv(
    Path(__file__).resolve().parents[2] / ".env"
)

# Connect to Supabase using environment variables.
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

if not SUPABASE_URL or not SUPABASE_KEY:
    raise RuntimeError("Missing Supabase environment variables")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)


class InventoryItem(BaseModel):
    food_name: str
    quantity: float = Field(ge=0)
    storage_type: str
    estimated_freshness_date: Optional[date] = None
    status: str = "available"


class InventoryUpdate(BaseModel):
    food_name: Optional[str] = None
    quantity: Optional[float] = Field(default=None, ge=0)
    storage_type: Optional[str] = None
    estimated_freshness_date: Optional[date] = None
    status: Optional[str] = None


# GET - Retrieve all inventory items
@router.get("")
def get_inventory():
    response = supabase.table("inventory").select("*").execute()
    return response.data


# POST - Add a new inventory item
@router.post("", status_code=201)
def add_inventory(item: InventoryItem):
    data = item.model_dump(mode="json", exclude_none=True)

    response = (
        supabase.table("inventory")
        .insert(data)
        .execute()
    )

    return response.data[0]


# PUT - Update an existing inventory item
@router.put("/{item_id}")
def update_inventory(item_id: UUID, item: InventoryUpdate):
    data = item.model_dump(
        mode="json",
        exclude_unset=True,
        exclude_none=True
    )

    if not data:
        raise HTTPException(
            status_code=400,
            detail="No fields provided to update"
        )

    response = (
        supabase.table("inventory")
        .update(data)
        .eq("id", str(item_id))
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Inventory item not found"
        )

    return response.data[0]


# DELETE - Remove an inventory item
@router.delete("/{item_id}")
def delete_inventory(item_id: UUID):
    response = (
        supabase.table("inventory")
        .delete()
        .eq("id", str(item_id))
        .execute()
    )

    if not response.data:
        raise HTTPException(
            status_code=404,
            detail="Inventory item not found"
        )

    return {"message": "Inventory item deleted"}
