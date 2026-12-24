.PHONY: install test test-js lint-py lint-js backend frontend all

## Install all dependencies
install:
	pip install -r backend/requirements.txt
	cd frontend && npm ci

## Run the backend tests (needs: pip install pytest)
test:
	pytest

## Run the frontend tests
test-js:
	cd frontend && npm test

## Lint backend Python code
lint-py:
	flake8 backend/ --max-line-length=100 --exclude=backend/tests/

## Lint frontend JS/JSX
lint-js:
	cd frontend && npm run lint

## Start backend dev server
backend:
	cd backend && uvicorn main:app --reload --port 8000

## Start frontend dev server (opens the sample week when no Firebase key is set)
frontend:
	cd frontend && npm start

## Run backend + frontend concurrently (requires 'make -j2')
all:
	$(MAKE) -j2 backend frontend
