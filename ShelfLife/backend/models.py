from datetime import date
from typing import Literal, Optional
from pydantic import BaseModel, Field

Storage = Literal["fridge", "freezer", "pantry"]
Status = Literal["active", "consumed", "discarded"]


class Box(BaseModel):
    """One detected object; corners are fractions (0-1) of the image width/height."""
    x1: float
    y1: float
    x2: float
    y2: float
    confidence: float


class DetectedItem(BaseModel):
    """A food found in a photo, before the user confirms it."""
    name: str
    category: str = "other"
    quantity: float = 1
    unit: str = "item"
    confidence: float = Field(0.5, ge=0, le=1)
    boxes: list[Box] = []  # filled by the YOLO detector; Gemini leaves it empty


class GeminiItem(BaseModel):
    """Schema Gemini fills in (no boxes: Gemini doesn't return reliable coordinates)."""
    name: str
    category: str = "other"
    quantity: float = 1
    unit: str = "item"
    confidence: float = Field(0.5, ge=0, le=1)


class ScanResult(DetectedItem):
    storage: Storage = "fridge"
    estimated_expiration: date
    shelf_life_days: int


class InventoryItemCreate(BaseModel):
    name: str
    category: str = "other"
    quantity: float = 1
    unit: str = "item"
    storage: Storage = "fridge"
    purchased_on: Optional[date] = None
    expires_on: Optional[date] = None
    priority: bool = False


class InventoryItemUpdate(BaseModel):
    name: Optional[str] = None
    quantity: Optional[float] = None
    unit: Optional[str] = None
    storage: Optional[Storage] = None
    expires_on: Optional[date] = None
    priority: Optional[bool] = None
    status: Optional[Status] = None


class InventoryItem(InventoryItemCreate):
    id: str
    status: Status = "active"
    image_url: Optional[str] = None


class RecipeRequest(BaseModel):
    priority_item_ids: list[str] = []      # inventory ids to feature (besides "use first" items)
    dietary_preferences: list[str] = []    # vegetarian, vegan, gluten-free, dairy-free, high-protein
    count: int = Field(12, ge=1, le=30)
    sort: Literal["best_match", "familiar", "fewest_to_buy", "quickest", "uses_most"] = "best_match"
    today: Optional[date] = None           # the user's date (the server may be in another time zone)


class Recipe(BaseModel):
    title: str
    uses_from_inventory: list[str]
    missing_ingredients: list[str]
    steps: list[str]
    why: str = ""
    image_url: Optional[str] = None
    source_url: Optional[str] = None
    category: Optional[str] = None
    area: Optional[str] = None
    ingredient_count: int = 0
    familiar: bool = False          # an everyday dish (see services/recipes.familiarity)
