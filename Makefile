.PHONY: dev lint typecheck test

dev:
	cd backend && uvicorn app.main:app --reload --host 0.0.0.0 --port 8080 &
	cd frontend && npm run dev

lint:
	cd backend && ruff check . && ruff format --check .
	cd frontend && npm run lint && npm run format:check

typecheck:
	cd backend && mypy app
	cd frontend && npx tsc --noEmit

test:
	cd backend && pytest
	cd frontend && npm run test -- --run
