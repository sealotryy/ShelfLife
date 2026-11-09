# ShelfLife

# FridgeAI 🥬

**An AI-powered food inventory and waste-reduction assistant.**

FridgeAI helps users reduce food waste by automatically identifying groceries, tracking estimated freshness, and generating personalized recipes using ingredients that should be consumed first.

Instead of manually maintaining a grocery inventory, users simply take pictures of their groceries or existing refrigerator contents. AI handles food recognition and helps organize their inventory.

## ✨ Features

### 1. AI-Powered Food Recognition
- Upload or take pictures of an entire grocery haul.
- Scan individual food items or existing refrigerator contents.
- Automatically identify multiple food items from a single image.
- Estimate quantities and allow users to correct detected items.

### 2. Smart Freshness Tracking
- Automatically estimate food shelf life based on food type and storage conditions.
- Track estimated freshness and expiration dates.
- Highlight ingredients that should be consumed soon.
- Allow users to manually adjust dates and storage information.
- Mark ingredients as consumed or discarded.

### 3. Personalized Recipe Generation
- Generate recipes using ingredients currently in the user's inventory.
- Prioritize ingredients nearing the end of their estimated shelf life.
- Allow users to manually select ingredients they want to use first.
- Customize recipes based on dietary preferences, available ingredients, and cooking time.
- Identify additional ingredients needed for each recipe.

### 4. Inventory Management
- Maintain a digital inventory of refrigerator contents.
- Update inventory through grocery scans and manual edits.
- Track approximate food quantities.
- Prevent duplicate entries when scanning existing groceries.

## 🛠️ Tech Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| AI / Computer Vision | Gemini Vision API |
| Recipe Generation | Gemini API |
| Database | Supabase (PostgreSQL) |
| Image Storage | Supabase Storage |
| Version Control | Git, GitHub |

## 🏗️ Architecture

```text
                  User
                    |
                    v
             React Frontend
                    |
                    v
             FastAPI Backend
                    |
          +---------+---------+
          |         |         |
          v         v         v
       Gemini   Freshness  Supabase
       Vision    Logic     Database
          |         |         |
          +---------+---------+
                    |
                    v
             User Inventory
                    |
                    v
             Gemini API
                    |
                    v
          Personalized Recipes
                    |
                    v
             React Frontend
```

### Food Recognition Workflow

1. User uploads a grocery or refrigerator image.
2. Gemini Vision identifies visible food items.
3. The backend validates and processes the detected items.
4. Freshness estimates are retrieved based on food type and storage conditions.
5. Detected items are presented for user confirmation.
6. Confirmed items are saved to the user's inventory.

### Recipe Generation Workflow

1. Retrieve the user's current food inventory.
2. Identify ingredients with the highest consumption priority.
3. Incorporate manually prioritized ingredients.
4. Send inventory and user preferences to Gemini.
5. Generate recipes that prioritize available ingredients nearing their estimated freshness limits.

## 📁 Project Structure

```text
fridge-ai/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.tsx
│   ├── package.json
│   └── ...
│
├── backend/
│   ├── routes/
│   ├── services/
│   │   ├── vision.py
│   │   ├── freshness.py
│   │   └── recipes.py
│   ├── database/
│   ├── main.py
│   └── requirements.txt
│
├── README.md
└── .gitignore
```

## 🚀 Getting Started

### Prerequisites

- Node.js and npm
- Python 3.10+
- Supabase account
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone <repository-url>
cd fridge-ai
```

### 2. Set Up the Backend

```bash
cd backend

python -m venv venv
source venv/bin/activate

pip install -r requirements.txt
```

Create a `.env` file:

```env
GEMINI_API_KEY=your_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_key
```

Start the backend:

```bash
uvicorn main:app --reload
```

### 3. Set Up the Frontend

```bash
cd frontend

npm install
npm run dev
```

Open the local development URL provided by Vite.

## 🗺️ Development Roadmap

- [ ] Build the frontend dashboard.
- [ ] Implement grocery image uploads.
- [ ] Integrate Gemini Vision for food recognition.
- [ ] Implement food inventory management.
- [ ] Develop automated freshness estimation.
- [ ] Integrate Supabase database and image storage.
- [ ] Implement recipe generation.
- [ ] Add manual food prioritization.
- [ ] Support scanning existing refrigerator contents.
- [ ] Test and refine the complete workflow.

## ⚠️ Food Safety Disclaimer

FridgeAI provides estimated freshness information for organizational purposes only. Estimates are not guarantees of food safety. Actual storage conditions, handling, packaging, and food safety guidelines should always take precedence. Visual AI detection cannot reliably determine whether food is safe to eat.

## 🎯 Project Goal

Make grocery management effortless, reduce avoidable food waste, and help people make better use of the food they already have.

---

*Built with ❤️ for [Hackathon Name]*
