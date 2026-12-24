# NutriSense AI

[![Tests](https://github.com/DeepanIsCool/NutriSenseAI/actions/workflows/test.yml/badge.svg?branch=master)](https://github.com/DeepanIsCool/NutriSenseAI/actions/workflows/test.yml)

A photo of a meal goes to Gemini, which estimates its calories, carbs, protein and fat and names common allergens. The
app keeps the meals and shows the last seven days as a masala dabba, the round steel spice tin: one bowl per day, today
in the middle. A coach, a seven-day meal planner and a search for places nearby work from the same account.

Built for a Google hackathon, Food & Health vertical.

![The sample week: seven bowls in a steel tin, today in the middle, and six meals to add](docs/this-week-1440.png)

<img src="docs/this-week-390.png" width="300" alt="The same week on a phone" />

In each bowl the disc's area is the day's calories, until it fills the bowl at 3,000 kcal. The dashed ring is the goal of
2,000 kcal, and the slices are the energy from carbs, protein and fat. "Show as a table" gives the exact numbers.

## Try the sample week

No key, no login and no backend.

```bash
git clone https://github.com/DeepanIsCool/NutriSenseAI.git
cd NutriSenseAI/frontend
npm ci        # Node 24
npm start     # http://localhost:3000
```

Without a Firebase key the front end opens a sample week. Its meals and numbers were prepared in advance: tapping a meal
adds it to today, no photo is sent and Gemini is not called. The page says so. Portions are ours; values per 100 g are
from [USDA FoodData Central](https://fdc.nal.usda.gov) (SR Legacy). "How it works" shows the text the server would send
to Gemini and Google Places.

`npm run build` in `frontend/` makes the same thing as static files in `frontend/build/`, which any static host can
serve. In a build that has a Firebase key, `?sample` opens it.

## Run the full app

You need Python 3.12, Node 24, a Google Cloud project with billing, a Firebase project and a Gemini API key.

### Keys

| File | Variable | Where it comes from |
|---|---|---|
| `.env` | `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com) |
| `.env` | `GEMINI_MODEL` | Optional. The default is `gemini-3.6-flash` |
| `.env` | `MAPS_API_KEY` | Cloud Console, Credentials. Needs Places API (New) |
| `.env` | `FIREBASE_SERVICE_ACCOUNT_PATH` | Firebase console, Service accounts, Generate key. Save the file in `backend/` |
| `frontend/.env.local` | `REACT_APP_FIREBASE_*` | Firebase console, Your apps, Web app |
| `frontend/.env.local` | `REACT_APP_MAPS_API_KEY` | Cloud Console, Credentials. Needs Maps JavaScript API. Only the map uses it |
| `frontend/.env.local` | `REACT_APP_API_URL` | The backend, `http://localhost:8000/api` on your own machine |

There are two files because Create React App reads only the ones in `frontend/`:

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env.local
```

In the Firebase console, turn on Authentication with email and password, and create a Firestore database in native mode.
The browser never reads Firestore itself, so the database rules can deny all access from clients.
The week and the coach's history need two Firestore indexes, defined in `firestore.indexes.json`:

```bash
firebase deploy --only firestore:indexes
```

### Start it

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# in a second terminal
cd frontend
npm ci
npm start
```

## How it is built

```
Browser                          React, static files
  sample week                    no requests
  live app (separate download)   Firebase Auth sign-in, then calls the API with its ID token
        |
FastAPI  backend/                verifies the token, reads the user id from it
  POST /api/scan                 photo -> Gemini -> checked -> Firestore
  POST /api/chat                 question + names of the last five meals -> Gemini
  POST /api/plan                 goal, cuisine, budget, restrictions -> Gemini -> checked -> Firestore
  GET  /api/dashboard            the last seven days, one dated entry per day
  GET  /api/places               Google Places API (New), Nearby Search
  GET  /health                   no sign-in needed
```

- **Users.** Every `/api` route takes the user from a verified Firebase ID token. A user id sent in a request is ignored.
- **Photos.** JPEG, PNG or WebP up to 5 MB. The app sends the photo to Gemini and stores the reading, not the photo.
- **Checked replies.** A reading with a missing field, or a plan without seven days of named meals with calories, is
  refused and not stored, so the next try asks Gemini again.
- **Repeated requests.** Readings and plans are kept in Firestore under a hash of the model name and every input, so the
  same photo or the same plan request is answered from the store.
- **Days.** The browser sends its offset from UTC, so a meal at one in the morning counts for the right date.
- **Places.** Restaurants, grocery stores or gyms within 2 km, most popular first. There is no filter for healthy food.
- **Sample.** `frontend/src/sample/` holds the meals and the same arithmetic as the backend. A backend test runs the
  sample meals through the real code and fails if a number, a prompt or the Places request differs.

`backend/agents/agent.py` also defines the services as Google ADK agents. The API does not use them.

## Tests

They need no keys and no network. Firebase, Gemini and Google Places are replaced by stand-ins in
`backend/tests/stubs.py` and in the test files.

```bash
pip install pytest        # inside the backend's virtual environment
make test                 # backend, from the repository root

cd frontend
npm test                  # front end
npm run lint
```

| Test file | What it holds |
|---|---|
| `backend/tests/test_week.py` | Meals on two and on seven days, gaps, time zones, averages |
| `backend/tests/test_gemini_service.py` | What is reused and what is not, the model setting, start-up from `.env`, checked readings and plans |
| `backend/tests/test_places.py` | The exact request to Google and what comes back |
| `backend/tests/test_auth.py` | No valid token, no answer; another user's id has no effect |
| `backend/tests/test_sample_contract.py` | The sample against the real backend code |
| `backend/tests/test_nutrisense.py` | Nutrition helpers, input checks, basic calls |
| `frontend/src/__tests__/` | Which mode opens, the tin, the sample, sign-in token on every call, photo reading, the planner, map markers, env files |

GitHub Actions runs the tests, the lint and a build without keys on every push to `master` and on pull requests.

## Limits

- The numbers for a photo are a model's estimate. They are not medical or dietary advice.
- The tests never call Gemini, Firebase or Google. After the move to `gemini-3.6-flash` (Google shut down
  `gemini-2.0-flash` on 1 June 2026) no call has been made with a real key.
- The daily goal of 2,000 kcal and the coach's goal ("maintain weight", no restrictions) are fixed. There is no profile page.
- A logged meal cannot be edited or deleted in the app.
- Stored readings and plans never expire, and there is no limit on how often a signed-in user can call.
- The backend uses `google-generativeai`, which Google no longer develops, and the front end uses Create React App 5.
- The two deploy workflows run on pushes to a branch called `main`. This repository's branch is `master`.

## Folders

```
backend/
  main.py               FastAPI app
  routes/               one file per /api route
  services/             gemini.py, firestore.py, maps.py
  utils/                week.py (seven dated days), auth.py, validators.py, nutrition.py
  agents/               Google ADK definitions, not used by the API
  tests/
frontend/src/
  App.jsx               opens the sample or the live app
  LiveApp.jsx           sign-in and the four live pages
  sample/               the sample week, its data and "How it works"
  components/           the tin, the table, readings and the live pages
  hooks/  utils/
docs/                   screenshots
firestore.indexes.json
```
